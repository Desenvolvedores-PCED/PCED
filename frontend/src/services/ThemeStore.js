/**
 * Estado do tema (claro ou escuro).
 *
 * O tema inicial é aplicado por public/theme-init.js antes de a página ser
 * pintada. O ThemeStore lê esse tema, guarda a escolha do usuário no
 * localStorage e, enquanto o usuário não escolher nada, acompanha o tema do
 * sistema operacional. Quem precisa reagir à troca (ex.: o switch) assina com
 * subscribe().
 */

const STORAGE_KEY = "ced-theme";
const THEME_COLORS = { dark: "#0a0e17", light: "#f4f6fa" };

/** @typedef {"light" | "dark"} Theme */

export class ThemeStore {
  /**
   * @param {{ root?: HTMLElement, storage?: Storage | null }} [options]
   */
  constructor({ root = document.documentElement, storage = safeLocalStorage() } = {}) {
    this.root = root;
    this.storage = storage;
    this.systemQuery = window.matchMedia("(prefers-color-scheme: light)");
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    /** @type {Set<(theme: Theme) => void>} */
    this.listeners = new Set();
    this.transitionTimer = 0;

    // Enquanto o usuário não escolher, acompanha o tema do sistema
    this.systemQuery.addEventListener("change", () => {
      if (!this.storedTheme()) this.apply(this.systemTheme(), { animate: true });
    });
  }

  /** @returns {Theme} Tema atual da página. */
  get current() {
    return this.root.dataset.theme === "light" ? "light" : "dark";
  }

  /** @returns {Theme | null} Tema escolhido pelo usuário, se houver. */
  storedTheme() {
    try {
      const value = this.storage?.getItem(STORAGE_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  }

  /** @returns {Theme} Tema preferido pelo sistema operacional. */
  systemTheme() {
    return this.systemQuery.matches ? "light" : "dark";
  }

  /** Alterna entre claro e escuro e guarda a escolha. */
  toggle() {
    const next = this.current === "dark" ? "light" : "dark";
    try {
      this.storage?.setItem(STORAGE_KEY, next);
    } catch {
      // Sem armazenamento (ex.: navegação privada): vale só para esta visita
    }
    this.apply(next, { animate: true });
  }

  /**
   * Aplica um tema na página e avisa os assinantes.
   * @param {Theme} theme
   * @param {{ animate?: boolean }} [options] animate = transição suave das cores.
   */
  apply(theme, { animate = false } = {}) {
    if (animate && !this.reducedMotion.matches) {
      this.root.classList.add("theme-transition");
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = window.setTimeout(() => this.root.classList.remove("theme-transition"), 400);
    }

    this.root.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_COLORS[theme]);
    this.listeners.forEach((listener) => listener(theme));
  }

  /**
   * Assina as trocas de tema. O ouvinte é chamado na hora com o tema atual.
   * @param {(theme: Theme) => void} listener
   * @returns {() => void} Cancela a assinatura.
   */
  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.current);
    return () => this.listeners.delete(listener);
  }
}

/** localStorage, ou null quando o navegador bloqueia o acesso. */
function safeLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
