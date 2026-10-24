/**
 * Configuração do servidor vinda de variáveis de ambiente (validada uma vez, na leitura).
 *
 * BACKEND_URL é o endereço do Django visto pelo servidor Next (ex.: http://127.0.0.1:8000
 * no desenvolvimento, um endereço interno em produção). Ele nunca vai para o navegador:
 * o site chama /api na mesma origem e o Next repassa ao Django (rewrites).
 * Nada sensível deve usar o prefixo NEXT_PUBLIC_, que é embutido no JavaScript do cliente.
 */

const DEFAULT_BACKEND_URL = "http://127.0.0.1:8000";

/** Endereço do Django sem barra final. Lança erro se a variável for inválida. */
export function backendUrl(): string {
  const raw = (process.env.BACKEND_URL ?? "").trim() || DEFAULT_BACKEND_URL;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`BACKEND_URL inválida: "${raw}". Use, por exemplo, http://127.0.0.1:8000`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`BACKEND_URL deve usar http ou https, recebido: ${url.protocol}`);
  }
  return url.origin + url.pathname.replace(/\/$/, "");
}

export const isProduction = process.env.NODE_ENV === "production";

const DEFAULT_SITE_URL = "http://localhost:3000";

/** Endereço público do site (SITE_URL), usado no sitemap e no robots.txt. */
export function siteUrl(): string {
  const raw = (process.env.SITE_URL ?? "").trim() || DEFAULT_SITE_URL;
  try {
    return new URL(raw).origin;
  } catch {
    throw new Error(`SITE_URL inválida: "${raw}". Use, por exemplo, https://campoescola.ufba.br`);
  }
}
