/**
 * Tema inicial da página decidido NO SERVIDOR, sem script nenhum.
 *
 * Ordem de preferência:
 *   1. escolha do usuário, guardada no cookie "ced-theme" pelo ThemeStore;
 *   2. tema do sistema operacional, enviado pelo navegador no cabeçalho
 *      Sec-CH-Prefers-Color-Scheme (Client Hint, pedido em next.config.ts);
 *   3. escuro (padrão do site).
 *
 * Como as páginas já são renderizadas a cada requisição (CSP com nonce), ler cookie e
 * cabeçalho aqui não custa nada — e a página nasce no tema certo, sem "piscar" e sem
 * script inline.
 */

export type Theme = "light" | "dark";

export const THEME_COOKIE = "ced-theme";
export const DEFAULT_THEME: Theme = "dark";
export const THEME_COLORS: Record<Theme, string> = { dark: "#0a0e17", light: "#f4f6fa" };

const isTheme = (value: unknown): value is Theme => value === "light" || value === "dark";

/** Escolhe o tema a partir do cookie e do Client Hint (valores crus da requisição). */
export function resolveTheme(cookieValue: string | undefined, colorSchemeHint: string | null): Theme {
  if (isTheme(cookieValue)) return cookieValue;
  const hint = colorSchemeHint?.trim().replace(/"/g, "");
  if (isTheme(hint)) return hint;
  return DEFAULT_THEME;
}
