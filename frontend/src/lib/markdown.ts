/**
 * Markdown simples das respostas do assistente de IA, convertido numa árvore de dados.
 *
 * Suporta só o que o assistente usa: **negrito**, *itálico*, listas com "-", "*", "•" ou
 * "1.", parágrafos, títulos "#" (viram parágrafos) e citações [n] das fontes.
 *
 * Segurança: nada aqui produz HTML. O resultado é uma árvore de objetos que o componente
 * React (components/assistant/Markdown.tsx) desenha como elementos — todo texto passa pelo
 * escape do React. Links das citações só usam endereços aprovados por safeUrl.
 */

import { safeUrl } from "@/lib/security/html";

/** Fonte que uma citação [n] pode apontar. */
export interface CitationSource {
  n: number | string;
  titulo: string;
  url?: string;
}

export type InlineNode =
  | { type: "text"; text: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "em"; children: InlineNode[] }
  | { type: "cite"; n: string; title: string; href?: string };

export type BlockNode = { type: "p"; children: InlineNode[] } | { type: "ul" | "ol"; items: InlineNode[][] };

const BOLD = /\*\*(.+?)\*\*/;
const ITALIC = /(^|[\s(])\*(?!\s)(.+?)\*(?=[\s).,;:!?]|$)/;
const CITE = /\[(\d{1,2})\]/;

/** Converte uma linha em nós de texto, negrito, itálico e citação. */
export function parseInline(text: string, sources: Map<string, CitationSource>): InlineNode[] {
  const nodes: InlineNode[] = [];
  let rest = text;

  while (rest) {
    // Procura a marcação que aparece primeiro na linha
    const candidates = [
      { kind: "bold" as const, match: BOLD.exec(rest) },
      { kind: "italic" as const, match: ITALIC.exec(rest) },
      { kind: "cite" as const, match: CITE.exec(rest) },
    ].filter((c): c is { kind: "bold" | "italic" | "cite"; match: RegExpExecArray } => c.match !== null);

    if (!candidates.length) {
      nodes.push({ type: "text", text: rest });
      break;
    }
    // Para o itálico, o "início" real é depois do espaço/parêntese capturado antes do "*"
    const start = (c: (typeof candidates)[number]) =>
      c.match.index + (c.kind === "italic" ? (c.match[1] ?? "").length : 0);
    const next = candidates.reduce((a, b) => (start(b) < start(a) ? b : a));
    const begin = start(next);
    if (begin > 0) nodes.push({ type: "text", text: rest.slice(0, begin) });

    const { match } = next;
    if (next.kind === "bold") {
      nodes.push({ type: "strong", children: parseInline(match[1] ?? "", sources) });
    } else if (next.kind === "italic") {
      nodes.push({ type: "em", children: parseInline(match[2] ?? "", sources) });
    } else {
      const n = match[1] ?? "";
      const source = sources.get(n);
      if (source) {
        const href = source.url ? safeUrl(source.url, "") : "";
        nodes.push({ type: "cite", n, title: source.titulo, ...(href ? { href } : {}) });
      } else {
        nodes.push({ type: "text", text: match[0] });
      }
    }
    rest = rest.slice(match.index + match[0].length);
  }
  return mergeText(nodes);
}

/** Junta nós de texto vizinhos (deixa a árvore e os testes mais simples). */
function mergeText(nodes: InlineNode[]): InlineNode[] {
  const out: InlineNode[] = [];
  for (const node of nodes) {
    const last = out.at(-1);
    if (node.type === "text" && last?.type === "text") last.text += node.text;
    else out.push(node);
  }
  return out;
}

/** Converte a resposta inteira em blocos (parágrafos e listas). */
export function parseMarkdown(text: string, sources: CitationSource[] = []): BlockNode[] {
  const byNumber = new Map(sources.map((s) => [String(s.n), s]));
  const blocks: BlockNode[] = [];
  type ListBlock = Extract<BlockNode, { type: "ul" | "ol" }>;
  let list: ListBlock | null = null;

  for (const rawLine of String(text ?? "").split("\n")) {
    const line = rawLine.trim();
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    const item = bullet ?? numbered;
    if (item) {
      const type: ListBlock["type"] = bullet ? "ul" : "ol";
      const current: ListBlock = list && list.type === type ? list : { type, items: [] };
      if (current !== list) {
        blocks.push(current);
        list = current;
      }
      current.items.push(parseInline(item[1] ?? "", byNumber));
    } else {
      list = null;
      if (line) blocks.push({ type: "p", children: parseInline(line.replace(/^#{1,6}\s+/, ""), byNumber) });
    }
  }
  return blocks;
}

/** Números citados no texto ("[1]", "[2]"...). */
export function citedNumbers(text: string): Set<string> {
  return new Set([...String(text).matchAll(/\[(\d{1,2})\]/g)].map((m) => m[1] ?? ""));
}
