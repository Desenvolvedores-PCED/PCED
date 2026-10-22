/**
 * Chat do assistente de IA da plataforma (#aiChatDrawer).
 *
 * As perguntas vão para o back-end, que busca os trechos relevantes da base de
 * conhecimento e gera a resposta com o Claude. A resposta chega em streaming,
 * com as fontes citadas como [n]. Se a IA não puder responder, o chat mostra
 * os trechos da base (modo degradado / de demonstração).
 *
 * Segurança: a resposta é convertida por renderMarkdown(), que escapa todo o
 * texto; as fontes são montadas com textContent e só aceitam links http(s)
 * ou relativos.
 */

import { Component } from "../../core/Component.js";
import { createElement, setHtml } from "../../core/dom.js";
import { raw, safeUrl } from "../../core/html.js";
import { citedNumbers, renderMarkdown } from "./markdown.js";

const MAX_HISTORY_MESSAGES = 12;
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TYPING_INDICATOR = raw(
  '<span class="ai-typing" aria-label="O assistente está escrevendo"><span></span><span></span><span></span></span>',
);

export class AssistantChat extends Component {
  /**
   * @param {Element | null} drawer Elemento #aiChatDrawer.
   * @param {{
   *   service: import("../../services/AssistantService.js").AssistantService,
   *   toggleButton?: Element | null,
   * }} deps toggleButton: o botão flutuante que abre/fecha o chat.
   */
  constructor(drawer, { service, toggleButton = null }) {
    super(drawer);
    this.service = service;
    this.toggleBtn = toggleButton;
    this.isOpen = false;
    this.busy = false;
    /** @type {Array<{ role: "user" | "assistant", content: string }>} */
    this.history = [];
    this.captchaToken = "";
    this.captchaWidget = null;
    this.configLoaded = false;
  }

  onMount() {
    this.messages = this.find("#aiChatMessages");
    this.form = this.find("#aiChatForm");
    this.input = this.find("#aiChatInput");
    this.sendBtn = this.find("#aiChatSend");
    this.captchaBox = this.find("#aiCaptcha");

    this.listen(this.toggleBtn, "click", () => (this.isOpen ? this.close() : this.open()));
    this.listen(this.find("#aiChatCloseBtn"), "click", () => this.close());
    this.listen(this.form, "submit", (e) => {
      e.preventDefault();
      this.submitInput();
    });
    this.findAll(".ai-quick-btn").forEach((btn) =>
      this.listen(btn, "click", () => this.ask(btn.textContent.trim())),
    );
  }

  /** Abre o chat (e, na primeira vez, carrega a configuração). */
  open() {
    this.isOpen = true;
    this.root.classList.add("open");
    this.toggleBtn?.setAttribute("aria-expanded", "true");
    this.input?.focus();
    this.loadConfig();
  }

  /** Fecha o chat. */
  close() {
    this.isOpen = false;
    this.root.classList.remove("open");
    this.toggleBtn?.setAttribute("aria-expanded", "false");
  }

  /** Na primeira abertura: avisa se a IA não está ativa e prepara o CAPTCHA, se houver. */
  async loadConfig() {
    if (this.configLoaded) return;
    this.configLoaded = true;
    try {
      const config = await this.service.fetchConfig();
      if (!config.iaAtiva) {
        this.appendNotice(
          "Modo de demonstração: a IA ainda não foi ativada neste servidor. " +
            "Por enquanto, mostro os trechos da base mais relevantes para cada pergunta.",
        );
      }
      if (config.turnstileSiteKey) this.setupCaptcha(config.turnstileSiteKey);
    } catch (err) {
      console.error(err);
    }
  }

  /**
   * Mostra o CAPTCHA Cloudflare Turnstile (carrega o script na primeira vez).
   * @param {string} siteKey Chave pública do Turnstile.
   */
  setupCaptcha(siteKey) {
    if (!this.captchaBox) return;
    this.captchaBox.hidden = false;
    const render = () => {
      this.captchaWidget = window.turnstile.render(this.captchaBox, {
        sitekey: siteKey,
        theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
        callback: (token) => {
          this.captchaToken = token;
        },
        "expired-callback": () => {
          this.captchaToken = "";
        },
      });
    };
    if (window.turnstile) {
      render();
      return;
    }
    const script = document.createElement("script");
    script.src = TURNSTILE_SRC;
    script.async = true;
    script.addEventListener("load", render);
    document.head.appendChild(script);
  }

  /** O token do CAPTCHA vale para uma pergunta só. */
  resetCaptcha() {
    this.captchaToken = "";
    if (this.captchaWidget !== null && window.turnstile) window.turnstile.reset(this.captchaWidget);
  }

  /** Envia o que foi digitado no campo de texto. */
  submitInput() {
    if (!this.input) return;
    const text = this.input.value.trim();
    if (!text || this.busy) return;
    this.input.value = "";
    this.ask(text);
  }

  /**
   * Bloqueia o envio enquanto uma resposta está chegando.
   * @param {boolean} busy
   */
  setBusy(busy) {
    this.busy = busy;
    if (this.input) this.input.disabled = busy;
    if (this.sendBtn) this.sendBtn.disabled = busy;
  }

  /** @param {string} text */
  appendUserMessage(text) {
    this.messages.appendChild(createElement("div", { className: "ai-msg ai-msg-user", text }));
    this.scrollToEnd();
  }

  /** @param {string} text Aviso do sistema (ex.: modo de demonstração). */
  appendNotice(text) {
    const msg = createElement("div", { className: "ai-msg ai-msg-bot" });
    msg.appendChild(createElement("span", { className: "ai-msg-notice", text }));
    this.messages.appendChild(msg);
    this.scrollToEnd();
  }

  scrollToEnd() {
    this.messages.scrollTop = this.messages.scrollHeight;
  }

  /**
   * Lista de fontes abaixo da resposta.
   * @param {import("./markdown.js").Source[]} sources
   * @param {{ withExcerpt?: boolean, citedOnly?: Set<string> | null }} [options]
   *   withExcerpt: mostra o trecho (modo degradado); citedOnly: só as fontes citadas.
   * @returns {HTMLElement | null}
   */
  static renderSources(sources, { withExcerpt = false, citedOnly = null } = {}) {
    const list = citedOnly ? sources.filter((s) => citedOnly.has(String(s.n))) : sources;
    if (!list.length) return null;

    const wrapper = createElement("div", { className: "ai-sources" });
    const title = createElement("div", {
      className: "ai-sources-title",
      text: withExcerpt ? "Trechos da base:" : "Fontes:",
    });
    const ol = document.createElement("ol");

    list.forEach((source) => {
      const li = document.createElement("li");
      li.value = Number(source.n) || 0;
      const href = source.url ? safeUrl(source.url, "") : "";
      if (href) {
        const a = createElement("a", { text: source.titulo });
        a.href = href;
        li.appendChild(a);
      } else {
        li.appendChild(document.createTextNode(source.titulo));
      }
      if (withExcerpt && source.trecho) {
        li.appendChild(createElement("span", { className: "ai-source-excerpt", text: source.trecho }));
      }
      ol.appendChild(li);
    });

    wrapper.append(title, ol);
    return wrapper;
  }

  /**
   * Faz uma pergunta ao assistente e mostra a resposta conforme ela chega.
   * @param {string} question
   */
  async ask(question) {
    if (this.busy || !this.messages) return;
    this.open();
    this.appendUserMessage(question);
    this.setBusy(true);

    const bubble = createElement("div", { className: "ai-msg ai-msg-bot" });
    setHtml(bubble, TYPING_INDICATOR);
    this.messages.appendChild(bubble);
    this.scrollToEnd();

    let answer = "";
    let sources = [];
    let outcome = "ok";

    const showNotice = (text, { error = false } = {}) => {
      bubble.textContent = "";
      if (error) bubble.classList.add("ai-msg-error");
      bubble.appendChild(createElement("span", { className: "ai-msg-notice", text }));
    };
    const appendSources = (options) => {
      const list = AssistantChat.renderSources(sources, options);
      if (list) bubble.appendChild(list);
    };

    try {
      await this.service.ask(
        { pergunta: question, historico: this.history, captcha: this.captchaToken },
        (event) => {
          switch (event.type) {
            case "sources":
              sources = Array.isArray(event.sources) ? event.sources : [];
              break;
            case "delta":
              answer += event.text;
              setHtml(bubble, renderMarkdown(answer, sources));
              break;
            case "done": {
              const cited = citedNumbers(answer);
              appendSources({ citedOnly: cited.size ? cited : null });
              break;
            }
            case "degraded":
              outcome = "degraded";
              showNotice(event.message);
              appendSources({ withExcerpt: true });
              break;
            case "refusal":
              outcome = "refusal";
              showNotice(event.message);
              break;
            case "error":
              outcome = "error";
              showNotice(event.message, { error: true });
              break;
          }
          this.scrollToEnd();
        },
      );
    } catch (err) {
      console.error(err);
      outcome = "error";
      showNotice(err.message || "Não foi possível falar com o assistente agora.", { error: true });
    } finally {
      this.resetCaptcha();
      this.setBusy(false);
      this.input?.focus();
      this.scrollToEnd();
    }

    // Só respostas geradas pela IA entram no histórico da conversa
    if (outcome === "ok" && answer) {
      this.history.push({ role: "user", content: question }, { role: "assistant", content: answer });
      this.history = this.history.slice(-MAX_HISTORY_MESSAGES);
    }
  }
}
