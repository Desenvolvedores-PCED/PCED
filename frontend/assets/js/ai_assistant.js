/**
 * Assistente de IA do Campo Escola Digital (chat da plataforma).
 *
 * As perguntas vão para o back-end (/api/assistente/), que busca os trechos
 * relevantes da base de conhecimento e gera a resposta com o Claude. A resposta
 * chega em streaming, com as fontes citadas como [n]. Se a IA não puder
 * responder, o chat mostra os trechos da base (modo degradado).
 */

import { askAssistant, fetchAssistantConfig } from "./api.js";

const MAX_HISTORY_MESSAGES = 12;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

/** Markdown simples (negrito, itálico, listas, parágrafos) + citações [n], sempre a partir de texto escapado. */
function renderMarkdown(text, sources) {
  const byNumber = new Map((sources || []).map(s => [String(s.n), s]));
  const inline = (line) => escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>")
    .replace(/\[(\d{1,2})\]/g, (match, n) => {
      const source = byNumber.get(n);
      if (!source) return match;
      const title = escapeHtml(source.titulo);
      return source.url
        ? `<a class="ai-cite" href="${escapeHtml(source.url)}" title="${title}">${n}</a>`
        : `<span class="ai-cite" title="${title}">${n}</span>`;
    });

  const html = [];
  let list = null;
  const closeList = () => {
    if (list) html.push(`</${list}>`);
    list = null;
  };

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (list !== type) {
        closeList();
        html.push(`<${type}>`);
        list = type;
      }
      html.push(`<li>${inline((bullet || numbered)[1])}</li>`);
    } else if (line) {
      closeList();
      html.push(`<p>${inline(line.replace(/^#{1,6}\s+/, ""))}</p>`);
    } else {
      closeList();
    }
  }
  closeList();
  return html.join("");
}

function renderSources(sources, { withExcerpt = false, citedOnly = null } = {}) {
  const list = citedOnly ? sources.filter(s => citedOnly.has(String(s.n))) : sources;
  if (!list.length) return null;

  const wrapper = document.createElement("div");
  wrapper.className = "ai-sources";
  const title = document.createElement("div");
  title.className = "ai-sources-title";
  title.textContent = withExcerpt ? "Trechos da base:" : "Fontes:";
  const ol = document.createElement("ol");

  list.forEach(source => {
    const li = document.createElement("li");
    li.value = source.n;
    if (source.url) {
      const a = document.createElement("a");
      a.href = source.url;
      a.textContent = source.titulo;
      li.appendChild(a);
    } else {
      li.appendChild(document.createTextNode(source.titulo));
    }
    if (withExcerpt && source.trecho) {
      const excerpt = document.createElement("span");
      excerpt.className = "ai-source-excerpt";
      excerpt.textContent = source.trecho;
      li.appendChild(excerpt);
    }
    ol.appendChild(li);
  });

  wrapper.append(title, ol);
  return wrapper;
}

export class PCEDAIAssistant {
  constructor() {
    this.drawer = document.getElementById("aiChatDrawer");
    this.messagesContainer = document.getElementById("aiChatMessages");
    this.form = document.getElementById("aiChatForm");
    this.inputField = document.getElementById("aiChatInput");
    this.sendBtn = document.getElementById("aiChatSend");
    this.toggleBtn = document.getElementById("aiAssistantToggle");
    this.captchaBox = document.getElementById("aiCaptcha");

    this.isOpen = false;
    this.busy = false;
    this.history = [];
    this.captchaToken = "";
    this.captchaWidget = null;
    this.configLoaded = false;

    this.init();
  }

  init() {
    if (this.toggleBtn) this.toggleBtn.addEventListener("click", () => this.toggleChat());

    const closeBtn = document.getElementById("aiChatCloseBtn");
    if (closeBtn) closeBtn.addEventListener("click", () => this.closeChat());

    if (this.form) {
      this.form.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleSendMessage();
      });
    }

    document.querySelectorAll(".ai-quick-btn").forEach(btn => {
      btn.addEventListener("click", () => this.sendUserPrompt(btn.textContent.trim()));
    });
  }

  /** Na primeira abertura: avisa se a IA não está ativa e prepara o CAPTCHA, se houver. */
  async loadConfig() {
    if (this.configLoaded) return;
    this.configLoaded = true;
    try {
      const config = await fetchAssistantConfig();
      if (!config.iaAtiva) {
        this.appendNotice(
          "Modo de demonstração: a IA ainda não foi ativada neste servidor. " +
          "Por enquanto, mostro os trechos da base mais relevantes para cada pergunta."
        );
      }
      if (config.turnstileSiteKey) this.setupCaptcha(config.turnstileSiteKey);
    } catch (err) {
      console.error(err);
    }
  }

  setupCaptcha(siteKey) {
    if (!this.captchaBox) return;
    this.captchaBox.hidden = false;
    const render = () => {
      this.captchaWidget = window.turnstile.render(this.captchaBox, {
        sitekey: siteKey,
        theme: document.documentElement.dataset.theme === "light" ? "light" : "dark",
        callback: (token) => { this.captchaToken = token; },
        "expired-callback": () => { this.captchaToken = ""; },
      });
    };
    if (window.turnstile) {
      render();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);
  }

  resetCaptcha() {
    this.captchaToken = "";
    if (this.captchaWidget !== null && window.turnstile) window.turnstile.reset(this.captchaWidget);
  }

  toggleChat() {
    if (this.isOpen) this.closeChat();
    else this.openChat();
  }

  openChat() {
    this.isOpen = true;
    if (this.drawer) this.drawer.classList.add("open");
    if (this.toggleBtn) this.toggleBtn.setAttribute("aria-expanded", "true");
    if (this.inputField) this.inputField.focus();
    this.loadConfig();
  }

  closeChat() {
    this.isOpen = false;
    if (this.drawer) this.drawer.classList.remove("open");
    if (this.toggleBtn) this.toggleBtn.setAttribute("aria-expanded", "false");
  }

  handleSendMessage() {
    if (!this.inputField) return;
    const text = this.inputField.value.trim();
    if (!text || this.busy) return;
    this.inputField.value = "";
    this.sendUserPrompt(text);
  }

  setBusy(busy) {
    this.busy = busy;
    if (this.inputField) this.inputField.disabled = busy;
    if (this.sendBtn) this.sendBtn.disabled = busy;
  }

  appendUserMessage(text) {
    const msg = document.createElement("div");
    msg.className = "ai-msg ai-msg-user";
    msg.textContent = text;
    this.messagesContainer.appendChild(msg);
    this.scrollToEnd();
  }

  appendNotice(text) {
    const msg = document.createElement("div");
    msg.className = "ai-msg ai-msg-bot";
    const notice = document.createElement("span");
    notice.className = "ai-msg-notice";
    notice.textContent = text;
    msg.appendChild(notice);
    this.messagesContainer.appendChild(msg);
    this.scrollToEnd();
  }

  scrollToEnd() {
    this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
  }

  async sendUserPrompt(userText) {
    if (this.busy || !this.messagesContainer) return;
    this.openChat();
    this.appendUserMessage(userText);
    this.setBusy(true);

    const bubble = document.createElement("div");
    bubble.className = "ai-msg ai-msg-bot";
    bubble.innerHTML = '<span class="ai-typing" aria-label="O assistente está escrevendo"><span></span><span></span><span></span></span>';
    this.messagesContainer.appendChild(bubble);
    this.scrollToEnd();

    let answer = "";
    let sources = [];
    let outcome = "ok";

    const showNotice = (text, { error = false } = {}) => {
      bubble.textContent = "";
      if (error) bubble.classList.add("ai-msg-error");
      const notice = document.createElement("span");
      notice.className = "ai-msg-notice";
      notice.textContent = text;
      bubble.appendChild(notice);
    };

    try {
      await askAssistant(
        { pergunta: userText, historico: this.history, captcha: this.captchaToken },
        (event) => {
          if (event.type === "sources") {
            sources = event.sources || [];
          } else if (event.type === "delta") {
            answer += event.text;
            bubble.innerHTML = renderMarkdown(answer, sources);
          } else if (event.type === "done") {
            const cited = new Set([...answer.matchAll(/\[(\d{1,2})\]/g)].map(m => m[1]));
            const list = renderSources(sources, { citedOnly: cited.size ? cited : null });
            if (list) bubble.appendChild(list);
          } else if (event.type === "degraded") {
            outcome = "degraded";
            showNotice(event.message);
            const list = renderSources(sources, { withExcerpt: true });
            if (list) bubble.appendChild(list);
          } else if (event.type === "refusal") {
            outcome = "refusal";
            showNotice(event.message);
          } else if (event.type === "error") {
            outcome = "error";
            showNotice(event.message, { error: true });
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
      if (this.inputField) this.inputField.focus();
      this.scrollToEnd();
    }

    // Só respostas geradas pela IA entram no histórico da conversa
    if (outcome === "ok" && answer) {
      this.history.push({ role: "user", content: userText }, { role: "assistant", content: answer });
      this.history = this.history.slice(-MAX_HISTORY_MESSAGES);
    }
  }
}
