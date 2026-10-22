/**
 * Carrossel em looping do topo da landing page.
 *
 * - Avança sozinho e volta ao primeiro slide depois do último;
 * - pausa ao passar o mouse, ao focar com teclado e quando a aba fica oculta;
 * - botão de pausar/retomar (para quem precisa de mais tempo de leitura);
 * - setas, pontos, teclas ← → e gesto de arrastar no celular;
 * - com "reduzir movimento" ativado no sistema, não avança sozinho.
 */

import { Component } from "../core/Component.js";

export class LoopCarousel extends Component {
  /**
   * @param {Element | null} root Elemento .hero-carousel.
   * @param {{ interval?: number }} [options] interval = tempo de cada slide (ms).
   */
  constructor(root, { interval = 6000 } = {}) {
    super(root);
    this.interval = interval;
    this.timer = null;
    this.remaining = null;
    this.stoppedByUser = false;
    this.hoverOrFocus = false;
  }

  onMount() {
    this.slides = this.findAll(".carousel-slide");
    if (this.slides.length < 2) return;

    this.dotsContainer = this.find(".carousel-dots");
    this.status = this.find("[data-carousel-status]");
    this.pauseBtn = this.find("[data-carousel-pause]");
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.index = Math.max(
      0,
      this.slides.findIndex((s) => s.classList.contains("is-active")),
    );

    this.root.style.setProperty("--carousel-interval", `${this.interval}ms`);
    this.buildDots();
    this.bindEvents();
    this.show(this.index, { announce: false });
    if (this.reducedMotion.matches) this.stop();
    this.updatePlayback();
  }

  onUnmount() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  /** Cria um ponto de navegação para cada slide. */
  buildDots() {
    this.dots = this.slides.map((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("aria-label", `Ir para o slide ${i + 1}`);
      this.listen(dot, "click", () => this.goTo(i));
      this.dotsContainer.appendChild(dot);
      return dot;
    });
  }

  /** Liga setas, pausa, teclado, mouse/foco, visibilidade da aba e gesto de arrastar. */
  bindEvents() {
    this.listen(this.find("[data-carousel-prev]"), "click", () => this.goTo(this.index - 1));
    this.listen(this.find("[data-carousel-next]"), "click", () => this.goTo(this.index + 1));
    this.listen(this.pauseBtn, "click", () => (this.stoppedByUser ? this.play() : this.stop()));

    this.listen(this.root, "mouseenter", () => this.setHover(true));
    this.listen(this.root, "mouseleave", () => this.setHover(false));
    this.listen(this.root, "focusin", () => this.setHover(true));
    this.listen(this.root, "focusout", (e) => {
      if (!this.root.contains(e.relatedTarget)) this.setHover(false);
    });

    this.listen(this.root, "keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.goTo(this.index - 1);
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        this.goTo(this.index + 1);
      }
    });

    this.listen(document, "visibilitychange", () => this.updatePlayback());
    this.listen(this.reducedMotion, "change", (e) => (e.matches ? this.stop() : this.play()));

    // Arrastar para os lados no toque (só conta se o gesto for mais horizontal que vertical)
    let startX = 0;
    let startY = 0;
    const viewport = this.find(".carousel-viewport");
    this.listen(viewport, "pointerdown", (e) => {
      startX = e.clientX;
      startY = e.clientY;
    });
    this.listen(viewport, "pointerup", (e) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        this.goTo(this.index + (dx < 0 ? 1 : -1));
      }
    });
  }

  /**
   * Vai para um slide (com volta circular) e reinicia o tempo.
   * @param {number} target Índice desejado; pode passar do fim ou ser negativo.
   */
  goTo(target) {
    const total = this.slides.length;
    this.show(((target % total) + total) % total);
    this.restartTimer();
  }

  /**
   * Exibe um slide e atualiza pontos, inert/aria-hidden e o anúncio para leitores de tela.
   * @param {number} next
   * @param {{ announce?: boolean }} [options]
   */
  show(next, { announce = true } = {}) {
    this.index = next;
    this.slides.forEach((slide, i) => {
      const active = i === next;
      slide.classList.toggle("is-active", active);
      slide.toggleAttribute("inert", !active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    this.dots.forEach((dot, i) => {
      const active = i === next;
      dot.classList.remove("is-active");
      if (active) this.restartDotAnimation(dot);
      dot.setAttribute("aria-current", active ? "true" : "false");
    });

    // Só anuncia trocas feitas pelo usuário (não interrompe leitores de tela no autoplay)
    if (announce && this.status && this.stoppedByUser) {
      const title = this.slides[next].querySelector(".carousel-title");
      this.status.textContent = `Slide ${next + 1} de ${this.slides.length}: ${title ? title.textContent : ""}`;
    }
  }

  /**
   * Reinicia a animação CSS da barra de progresso de um ponto.
   * @param {HTMLElement} dot
   */
  restartDotAnimation(dot) {
    dot.classList.remove("is-active");
    void dot.offsetWidth; // força o navegador a recalcular o estilo, recomeçando a animação
    dot.classList.add("is-active");
  }

  /**
   * Pausa temporária enquanto o mouse ou o foco estão no carrossel.
   * @param {boolean} value
   */
  setHover(value) {
    this.hoverOrFocus = value;
    this.updatePlayback();
  }

  /** Retoma o avanço automático (botão "retomar"). */
  play() {
    this.stoppedByUser = false;
    this.remaining = null;
    this.pauseBtn.setAttribute("aria-label", "Pausar carrossel");
    this.updatePlayback();
    // A barra de progresso recomeça do zero junto com o timer
    this.restartDotAnimation(this.dots[this.index]);
  }

  /** Para o avanço automático (botão "pausar" ou "reduzir movimento"). */
  stop() {
    this.stoppedByUser = true;
    this.pauseBtn.setAttribute("aria-label", "Retomar carrossel");
    this.updatePlayback();
  }

  /** Liga ou desliga o timer conforme pausa do usuário, hover/foco e visibilidade da aba. */
  updatePlayback() {
    const paused = this.hoverOrFocus || document.hidden;
    this.root.classList.toggle("is-stopped", this.stoppedByUser);
    this.root.classList.toggle("is-paused", paused && !this.stoppedByUser);

    if (this.stoppedByUser || paused) {
      this.clearTimer();
    } else if (!this.timer) {
      this.startTimer(this.remaining ?? this.interval);
    }
  }

  /**
   * Agenda a troca para o próximo slide.
   * @param {number} delay Em milissegundos.
   */
  startTimer(delay) {
    this.startedAt = performance.now();
    this.currentDelay = delay;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.remaining = null;
      this.show((this.index + 1) % this.slides.length);
      this.startTimer(this.interval);
    }, delay);
  }

  /** Cancela o timer, guardando o tempo restante para retomar de onde parou. */
  clearTimer() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    // Guarda o tempo restante para a barra de progresso e o timer continuarem juntos
    this.remaining = Math.max(0, this.currentDelay - (performance.now() - this.startedAt));
  }

  /** Recomeça a contagem do slide atual do zero. */
  restartTimer() {
    clearTimeout(this.timer);
    this.timer = null;
    this.remaining = null;
    this.updatePlayback();
  }
}
