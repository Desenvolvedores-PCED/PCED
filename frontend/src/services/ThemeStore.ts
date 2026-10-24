/**
 * Estado do tema (claro ou escuro).
 *
 * O tema inicial vem do servidor (src/lib/theme.ts), já no HTML. O ThemeStore lê esse tema,
 * guarda a escolha do usuário (localStorage + cookie, para o servidor acertar a próxima
 * página) e, enquanto o usuário não escolher nada, acompanha o tema do sistema operacional.
 * Quem precisa reagir à troca (o hook useTheme) assina com subscribe().
 */

import { THEME_COLORS, THEME_COOKIE, type Theme } from "@/lib/theme";

export type { Theme };

const STORAGE_KEY = THEME_COOKIE;

/** localStorage, ou null quando o navegador bloqueia o acesso. */
function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export class ThemeStore {
  private readonly listeners = new Set<(theme: Theme) => void>();
  private readonly systemQuery: MediaQueryList;
  private readonly reducedMotion: MediaQueryList;
  private transitionTimer = 0;

  constructor(
    private readonly root: HTMLElement = document.documentElement,
    private readonly storage: Storage | null = safeLocalStorage(),
  ) {
    this.systemQuery = window.matchMedia("(prefers-color-scheme: light)");
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Enquanto o usuário não escolher, acompanha o tema do sistema
    this.systemQuery.addEventListener("change", () => {
      if (!this.storedTheme()) this.apply(this.systemTheme(), { animate: true });
    });
  }

  /** Tema atual da página. */
  get current(): Theme {
    return this.root.dataset.theme === "light" ? "light" : "dark";
  }

  /** Tema escolhido pelo usuário, se houver. */
  storedTheme(): Theme | null {
    try {
      const value = this.storage?.getItem(STORAGE_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch {
      return null;
    }
  }

  /** Tema preferido pelo sistema operacional. */
  systemTheme(): Theme {
    return this.systemQuery.matches ? "light" : "dark";
  }

  /** Alterna entre claro e escuro e guarda a escolha. */
  toggle(): void {
    const next: Theme = this.current === "dark" ? "light" : "dark";
    try {
      this.storage?.setItem(STORAGE_KEY, next);
    } catch {
      // Sem armazenamento (ex.: navegação privada): vale só para esta visita
    }
    this.writeCookie(next);
    this.apply(next, { animate: true });
  }

  /**
   * Na primeira carga: reaplica a escolha guardada no localStorage (visitantes do site antigo
   * ainda não têm o cookie) e grava o cookie para o servidor acertar as próximas páginas.
   */
  restore(): void {
    const stored = this.storedTheme();
    if (!stored) return;
    this.writeCookie(stored);
    if (stored !== this.current) this.apply(stored);
  }

  /**
   * Cookie com a escolha: o servidor entrega a próxima página já no tema certo. Não é
   * sensível (só "light"/"dark"); SameSite=Lax, e Secure quando o site está em HTTPS.
   */
  private writeCookie(theme: Theme): void {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${THEME_COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  /** Aplica um tema na página e avisa os assinantes (animate = transição suave das cores). */
  apply(theme: Theme, { animate = false }: { animate?: boolean } = {}): void {
    if (animate && !this.reducedMotion.matches) {
      this.root.classList.add("theme-transition");
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = window.setTimeout(() => this.root.classList.remove("theme-transition"), 400);
    }
    this.root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
    this.listeners.forEach((listener) => listener(theme));
  }

  /** Assina as trocas de tema; o ouvinte é chamado na hora com o tema atual. Devolve o cancelamento. */
  subscribe(listener: (theme: Theme) => void): () => void {
    this.listeners.add(listener);
    listener(this.current);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

let shared: ThemeStore | null = null;

/** Instância única do navegador (criada no primeiro uso, nunca no servidor). */
export function themeStore(): ThemeStore {
  shared ??= new ThemeStore();
  return shared;
}
