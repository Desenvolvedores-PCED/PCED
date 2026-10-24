/**
 * Carregamento sob demanda do CAPTCHA Cloudflare Turnstile (usado pelo chat da IA).
 *
 * O script só é baixado quando o servidor informa uma chave pública. A CSP permite o script
 * por 'strict-dynamic' (ele é inserido por um script nosso, que carrega o nonce) e pela
 * origem liberada em script-src/frame-src (lib/security/csp.ts).
 */

import { TURNSTILE_ORIGIN } from "@/lib/security/csp";

export interface TurnstileOptions {
  sitekey: string;
  theme: "light" | "dark";
  callback: (token: string) => void;
  "expired-callback": () => void;
}

/** O que usamos da API global do Turnstile. */
export interface Turnstile {
  render(container: HTMLElement, options: TurnstileOptions): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT_SRC = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;

let loading: Promise<Turnstile> | null = null;

/** Carrega o script uma vez só (as próximas chamadas reaproveitam a mesma promessa). */
export function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.addEventListener("load", () =>
      window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile indisponível.")),
    );
    script.addEventListener("error", () => {
      loading = null; // permite tentar de novo depois
      reject(new Error("Não foi possível carregar o CAPTCHA."));
    });
    document.head.appendChild(script);
  });
  return loading;
}
