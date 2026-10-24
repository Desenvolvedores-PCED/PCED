/**
 * Utilidades de segurança para conteúdo vindo de fora (API ou usuário).
 *
 * No React, o texto já é escapado ao renderizar; estas funções cobrem o resto:
 * - `html```: template que ESCAPA toda interpolação. Usado só onde é preciso gerar um
 *   documento HTML em texto (o relatório do screening, aberto numa janela nova);
 * - `safeUrl`: só deixa passar http(s), mailto ou endereços relativos em href
 *   (bloqueia "javascript:", "data:"...);
 * - `safeCssColor`: aceita apenas cores CSS simples ou variáveis do tema antes de aplicar
 *   uma cor vinda da API.
 */

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
};

/** Escapa os caracteres especiais de HTML (serve para conteúdo e atributos entre aspas). */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"'`]/g, (ch) => ESCAPES[ch] ?? ch);
}

/** Trecho de HTML já escapado (ou fixo e confiável) que pode ir para o documento como está. */
export class SafeHtml {
  constructor(readonly value: string) {
    Object.freeze(this);
  }

  toString(): string {
    return this.value;
  }
}

/** SafeHtml passa direto, listas são concatenadas, null/undefined/false viram "", o resto é escapado. */
function toHtml(value: unknown): string {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(toHtml).join("");
  if (value === null || value === undefined || value === false) return "";
  return escapeHtml(value);
}

/**
 * Tagged template que escapa todas as interpolações.
 * @example html`<h4>${campo.nome}</h4>` // um nome com "<script>" vira texto
 */
export function html(strings: TemplateStringsArray, ...values: unknown[]): SafeHtml {
  let out = strings[0] ?? "";
  values.forEach((value, i) => {
    out += toHtml(value) + (strings[i + 1] ?? "");
  });
  return new SafeHtml(out);
}

/** Marca HTML fixo, escrito no código-fonte, como confiável. NUNCA use com dados de fora. */
export function raw(trustedHtml: string): SafeHtml {
  return new SafeHtml(String(trustedHtml));
}

/**
 * Endereço seguro para href: http(s), mailto ou relativo ao site; o resto vira `fallback`.
 * @param url endereço vindo de fora
 * @param fallback valor usado quando o endereço é recusado
 */
export function safeUrl(url: unknown, fallback = "#"): string {
  const value = String(url ?? "").trim();
  if (!value) return fallback;
  // Navegadores ignoram caracteres de controle e espaços em "java\tscript:"
  const compact = value.replace(/[\u0000- ]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i);
  if (!scheme) return value; // relativo: "/plataforma#mapa", "#topo"
  return ["http", "https", "mailto"].includes((scheme[1] ?? "").toLowerCase()) ? value : fallback;
}

/** Endereço externo (http/https)? Usado para abrir em nova aba com rel="noopener noreferrer". */
export function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/** Cor CSS simples (#rgb, rgb(), hsl()) ou variável do tema (var(--nome)); senão, `fallback`. */
export function safeCssColor(color: unknown, fallback: string): string {
  const value = String(color ?? "").trim();
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value;
  if (/^(rgb|rgba|hsl|hsla)\(\s*[\d.,%\s/]+\)$/i.test(value)) return value;
  if (/^var\(--[a-z0-9-]+\)$/i.test(value)) return value;
  return fallback;
}
