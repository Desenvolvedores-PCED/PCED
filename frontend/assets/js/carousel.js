/**
 * Carrossel em looping do topo da landing page.
 *
 * - Avança sozinho e volta ao primeiro slide depois do último
 * - Pausa ao passar o mouse, ao focar com teclado e quando a aba fica oculta
 * - Botão de pausar/retomar (para quem precisa de mais tempo de leitura)
 * - Setas, pontos, teclas ← → e gesto de arrastar no celular
 * - Com "reduzir movimento" ativado no sistema, não avança sozinho
 */
export class LoopCarousel {
  constructor(root, { interval = 6000 } = {}) {
    this.root = root;
    this.slides = [...root.querySelectorAll(".carousel-slide")];
    this.dotsContainer = root.querySelector(".carousel-dots");
    this.status = root.querySelector("[data-carousel-status]");
    this.pauseBtn = root.querySelector("[data-carousel-pause]");
    this.interval = interval;
    this.index = Math.max(0, this.slides.findIndex(s => s.classList.contains("is-active")));
    this.timer = null;
    this.stoppedByUser = false;
    this.hoverOrFocus = false;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    if (this.slides.length < 2) return;

    root.style.setProperty("--carousel-interval", `${interval}ms`);
    this.buildDots();
    this.bindEvents();
    this.show(this.index, { announce: false });
    if (this.reducedMotion.matches) this.stop();
    this.updatePlayback();
  }

  buildDots() {
    this.dots = this.slides.map((_, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("aria-label", `Ir para o slide ${i + 1}`);
      dot.addEventListener("click", () => this.goTo(i));
      this.dotsContainer.appendChild(dot);
      return dot;
    });
  }

  bindEvents() {
    this.root.querySelector("[data-carousel-prev]").addEventListener("click", () => this.goTo(this.index - 1));
    this.root.querySelector("[data-carousel-next]").addEventListener("click", () => this.goTo(this.index + 1));
    this.pauseBtn.addEventListener("click", () => (this.stoppedByUser ? this.play() : this.stop()));

    this.root.addEventListener("mouseenter", () => this.setHover(true));
    this.root.addEventListener("mouseleave", () => this.setHover(false));
    this.root.addEventListener("focusin", () => this.setHover(true));
    this.root.addEventListener("focusout", (e) => {
      if (!this.root.contains(e.relatedTarget)) this.setHover(false);
    });

    this.root.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); this.goTo(this.index - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); this.goTo(this.index + 1); }
    });

    document.addEventListener("visibilitychange", () => this.updatePlayback());
    this.reducedMotion.addEventListener("change", (e) => (e.matches ? this.stop() : this.play()));

    // Arrastar para os lados no toque
    let startX = 0;
    let startY = 0;
    const viewport = this.root.querySelector(".carousel-viewport");
    viewport.addEventListener("pointerdown", (e) => {
      startX = e.clientX;
      startY = e.clientY;
    });
    viewport.addEventListener("pointerup", (e) => {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        this.goTo(this.index + (dx < 0 ? 1 : -1));
      }
    });
  }

  goTo(target) {
    const total = this.slides.length;
    this.show(((target % total) + total) % total);
    this.restartTimer();
  }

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
      if (active) {
        void dot.offsetWidth; // reinicia a animação da barra de progresso
        dot.classList.add("is-active");
      }
      dot.setAttribute("aria-current", active ? "true" : "false");
    });

    // Só anuncia trocas feitas pelo usuário (não interrompe leitores de tela no autoplay)
    if (announce && this.status && this.stoppedByUser) {
      const title = this.slides[next].querySelector(".carousel-title");
      this.status.textContent = `Slide ${next + 1} de ${this.slides.length}: ${title ? title.textContent : ""}`;
    }
  }

  setHover(value) {
    this.hoverOrFocus = value;
    this.updatePlayback();
  }

  play() {
    this.stoppedByUser = false;
    this.remaining = null;
    this.pauseBtn.setAttribute("aria-label", "Pausar carrossel");
    this.updatePlayback();
    // A barra de progresso recomeça do zero junto com o timer
    const dot = this.dots[this.index];
    dot.classList.remove("is-active");
    void dot.offsetWidth;
    dot.classList.add("is-active");
  }

  stop() {
    this.stoppedByUser = true;
    this.pauseBtn.setAttribute("aria-label", "Retomar carrossel");
    this.updatePlayback();
  }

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

  clearTimer() {
    if (!this.timer) return;
    clearTimeout(this.timer);
    this.timer = null;
    // Guarda o tempo restante para a barra de progresso e o timer continuarem juntos
    this.remaining = Math.max(0, this.currentDelay - (performance.now() - this.startedAt));
  }

  restartTimer() {
    clearTimeout(this.timer);
    this.timer = null;
    this.remaining = null;
    this.updatePlayback();
  }
}
