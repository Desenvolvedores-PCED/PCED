/**
 * Template de HTML seguro: html`...`.
 *
 * Toda interpolação ${valor} é ESCAPADA por padrão, então um texto vindo da API
 * como "<img onerror=...>" aparece na tela como texto, e não vira HTML.
 * Só entra sem escape o que já é um SafeHtml: o resultado de outro html`...`
 * (para compor templates) ou de raw(), reservado a HTML fixo e confiável
 * escrito no próprio código (ex.: o desenho SVG da bacia).
 *
 * Use setHtml() (src/core/dom.js) para colocar o resultado na página: ele só
 * aceita SafeHtml, o que impede passar uma string crua para innerHTML por engano.
 */

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
};

/**
 * Escapa os caracteres especiais de HTML. Serve tanto para conteúdo de
 * elementos quanto para valores de atributos entre aspas.
 * @param {unknown} value Qualquer valor; null/undefined viram "".
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"'`]/g, (ch) => ESCAPES[ch]);
}

/** Trecho de HTML que já foi escapado (ou é confiável) e pode ir para a página como está. */
export class SafeHtml {
  /** @param {string} value HTML pronto. */
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  /** @returns {string} */
  toString() {
    return this.value;
  }
}

/**
 * Converte um valor interpolado em HTML: SafeHtml passa direto, listas são
 * concatenadas (cada item tratado do mesmo jeito) e o resto é escapado.
 * null, undefined e false viram "" (útil em ${cond && html`...`}).
 * @param {unknown} value
 * @returns {string}
 */
function toHtml(value) {
  if (value instanceof SafeHtml) return value.value;
  if (Array.isArray(value)) return value.map(toHtml).join("");
  if (value === null || value === undefined || value === false) return "";
  return escapeHtml(value);
}

/**
 * Tagged template que escapa todas as interpolações.
 * @example html`<h4>${campo.nome}</h4>` // nome com "<script>" vira texto
 * @param {TemplateStringsArray} strings
 * @param {...unknown} values
 * @returns {SafeHtml}
 */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) {
    out += toHtml(values[i]) + strings[i + 1];
  }
  return new SafeHtml(out);
}

/**
 * Marca um HTML como confiável, sem escape. Use SOMENTE com HTML fixo escrito
 * no código-fonte, nunca com dados da API ou digitados pelo usuário.
 * @param {string} trustedHtml
 * @returns {SafeHtml}
 */
export function raw(trustedHtml) {
  return new SafeHtml(String(trustedHtml));
}

/**
 * Junta vários trechos com um separador (escapado, se for texto).
 * @param {Iterable<unknown>} items
 * @param {unknown} [separator=""]
 * @returns {SafeHtml}
 */
export function join(items, separator = "") {
  const sep = toHtml(separator);
  return new SafeHtml([...items].map(toHtml).join(sep));
}

/**
 * Garante que um endereço vindo de fora só seja usado em href se for
 * http(s), mailto ou relativo ao site. Bloqueia "javascript:", "data:" etc.
 * @param {unknown} url
 * @param {string} [fallback="#"] Valor usado quando o endereço é recusado.
 * @returns {string}
 */
export function safeUrl(url, fallback = "#") {
  const value = String(url ?? "").trim();
  if (!value) return fallback;
  // Remove caracteres de controle e espaços que navegadores ignoram em "java\tscript:"
  // eslint-disable-next-line no-control-regex
  const compact = value.replace(/[\u0000- ]/g, "");
  const scheme = compact.match(/^([a-z][a-z0-9+.-]*):/i);
  if (!scheme) return value; // relativo: "pced.html#mapa", "/docs/x", "#topo"
  return ["http", "https", "mailto"].includes(scheme[1].toLowerCase()) ? value : fallback;
}

/**
 * Aceita só cores CSS simples (#rgb, #rrggbb, #rrggbbaa, rgb()/rgba()/hsl()) ou
 * uma variável do tema (var(--nome)).
 * Usada antes de aplicar uma cor que veio da API como propriedade CSS.
 * @param {unknown} color
 * @param {string} fallback
 * @returns {string}
 */
export function safeCssColor(color, fallback) {
  const value = String(color ?? "").trim();
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value;
  if (/^(rgb|rgba|hsl|hsla)\(\s*[\d.,%\s/]+\)$/i.test(value)) return value;
  // Tokens do tema, como o back-end cadastra: var(--color-emerald)
  if (/^var\(--[a-z0-9-]+\)$/i.test(value)) return value;
  return fallback;
}
