/**
 * Busca por nome no mapa (lógica pura, sem DOM): quando buscar, como agrupar e ordenar as
 * sugestões e como comparar nomes (sem acento, sem caixa, sem "Campo de").
 */

import { ANP_SEARCH_LAYERS, type AnpSearchResult, SEARCH_MAX_CHARS, SEARCH_MIN_CHARS } from "./anpLayers";

/** Título de cada grupo de sugestões. */
export const SEARCH_GROUP_LABELS: Record<string, string> = {
  pocos: "Poços",
  campos: "Campos",
  bacias: "Bacias",
  blocos: "Blocos",
};

const PREFIX = /^(?:campo|bacia|bloco|poco)s?(?:\s+(?:de|do|da|dos|das))?\s+/;

/** "Campo de Água Grande" -> "agua grande" (igual ao normalize_name do Django). */
export function normalizeName(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(PREFIX, "");
}

/** Se o texto já pode ir para a API (tamanho dentro dos limites). */
export function canSearch(query: string): boolean {
  const length = query.trim().replace(/\s+/g, " ").length;
  return length >= SEARCH_MIN_CHARS && length <= SEARCH_MAX_CHARS;
}

/** 0 = nome igual, 1 = começa com o texto, 2 = alguma palavra começa, 3 = só contém. */
export function matchRank(title: string, query: string): number {
  const name = normalizeName(title);
  const text = normalizeName(query);
  if (!text) return 3;
  if (name === text) return 0;
  if (name.startsWith(text)) return 1;
  if (name.split(/[\s\-/]+/).some((word) => word.startsWith(text))) return 2;
  return 3;
}

export interface SearchOption {
  result: AnpSearchResult;
  /** Posição na lista inteira (navegação pelo teclado). */
  index: number;
}

export interface SearchGroup {
  camada: string;
  label: string;
  options: SearchOption[];
}

/**
 * Sugestões agrupadas por tipo (Poços, Campos, Bacias, Blocos; grupos vazios somem), com os
 * melhores nomes primeiro em cada grupo e um índice contínuo para as setas do teclado.
 */
export function groupResults(results: readonly AnpSearchResult[], query: string): SearchGroup[] {
  const order: string[] = [...ANP_SEARCH_LAYERS];
  for (const result of results) if (!order.includes(result.camada)) order.push(result.camada);

  let index = 0;
  return order.flatMap((camada) => {
    const items = results
      .filter((result) => result.camada === camada)
      .map((result) => ({
        result,
        rank: matchRank(result.titulo, query),
        name: normalizeName(result.titulo),
      }))
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, "pt-BR"));
    if (!items.length) return [];
    return [
      {
        camada,
        label: SEARCH_GROUP_LABELS[camada] ?? camada,
        options: items.map(({ result }) => ({ result, index: index++ })),
      },
    ];
  });
}

/** Todas as opções na ordem de exibição. */
export function flattenGroups(groups: readonly SearchGroup[]): AnpSearchResult[] {
  return groups.flatMap((group) => group.options.map((option) => option.result));
}

/** Próxima opção ativa ao apertar seta para baixo (+1) ou para cima (-1), dando a volta. */
export function moveActive(current: number, delta: 1 | -1, total: number): number {
  if (total <= 0) return -1;
  if (current < 0) return delta === 1 ? 0 : total - 1;
  return (current + delta + total) % total;
}

/**
 * Campo do conteúdo do site (seed) com o mesmo nome de um campo da ANP, comparando sem acento,
 * sem caixa e sem "Campo de" ("Campo de Candeias" = "CANDEIAS"); null se não houver.
 */
export function matchSeedField<T extends { nome: string }>(fields: readonly T[], anpName: string): T | null {
  const name = normalizeName(anpName);
  return fields.find((field) => normalizeName(field.nome) === name) ?? null;
}
