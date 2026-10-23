/**
 * Markdown simples para as respostas do assistente de IA.
 *
 * Suporta só o que o assistente usa: **negrito**, *itálico*, listas com "-",
 * "*", "•" ou "1.", parágrafos, títulos "#" (viram parágrafos) e citações [n]
 * das fontes. O texto é ESCAPADO antes de qualquer marcação ser aplicada, então
 * HTML vindo da IA (ou de um documento da base) nunca é interpretado.
 */

import { escapeHtml, raw, safeUrl } from "../../core/html.js";

/**
 * @typedef {object} Source
 * @property {number | string} n   Número da citação.
 * @property {string} titulo        Título do documento.
 * @property {string} [url]         Endereço do documento (só http/https/relativo é aceito).
 * @property {string} [trecho]      Trecho usado na resposta.
 */

/**
 * Formatação dentro de uma linha: negrito, itálico e citações.
 * @param {string} line Texto cru (ainda não escapado).
 * @param {Map<string, Source>} byNumber Fontes pelo número.
 * @returns {string} HTML seguro.
 */
function renderInline(line, byNumber) {
  return escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/g, "$1<em>$2</em>")
    .replace(/\[(\d{1,2})\]/g, (match, n) => {
      const source = byNumber.get(n);
      if (!source) return match;
      const title = escapeHtml(source.titulo);
      const href = source.url ? safeUrl(source.url, "") : "";
      return href
        ? `<a class="ai-cite" href="${escapeHtml(href)}" title="${title}">${n}</a>`
        : `<span class="ai-cite" title="${title}">${n}</span>`;
    });
}

/**
 * Converte a resposta do assistente em HTML seguro.
 * @param {string} text Texto em markdown simples.
 * @param {Source[]} [sources] Fontes para transformar [n] em links.
 * @returns {import("../../core/html.js").SafeHtml}
 */
export function renderMarkdown(text, sources = []) {
  const byNumber = new Map((sources || []).map((s) => [String(s.n), s]));
  const out = [];
  /** @type {"ul" | "ol" | null} */
  let list = null;
  const closeList = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };

  for (const rawLine of String(text ?? "").split("\n")) {
    const line = rawLine.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const type = bullet ? "ul" : "ol";
      if (list !== type) {
        closeList();
        out.push(`<${type}>`);
        list = type;
      }
      out.push(`<li>${renderInline((bullet || numbered)[1], byNumber)}</li>`);
    } else if (line) {
      closeList();
      out.push(`<p>${renderInline(line.replace(/^#{1,6}\s+/, ""), byNumber)}</p>`);
    } else {
      closeList();
    }
  }
  closeList();
  // Seguro: cada pedaço de texto passou por escapeHtml em renderInline
  return raw(out.join(""));
}

/**
 * Números citados no texto ("[1]", "[2]"...).
 * @param {string} text
 * @returns {Set<string>}
 */
export function citedNumbers(text) {
  return new Set([...String(text).matchAll(/\[(\d{1,2})\]/g)].map((m) => m[1]));
}
