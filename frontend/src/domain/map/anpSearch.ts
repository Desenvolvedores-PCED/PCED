/**
 * Painel de busca do mapa (lógica pura, sem DOM): o estado da busca (texto, aba, bacia e
 * filtros), como ele vai e volta da URL, os endereços da API, os chips de filtros ativos e a
 * navegação pelo teclado na lista de resultados.
 *
 * Os filtros têm a forma `<modalidade>.<chave>` (ex.: "pocos.categoria") e, nos intervalos,
 * `<modalidade>.<chave>_min` / `_max` — os mesmos nomes que o Django aceita em /api/anp/busca/.
 */

import {
  type AnpFeature,
  type AnpFilterDef,
  type AnpSearchGroup,
  type AnpSearchItem,
  SEARCH_MAX_CHARS,
  SEARCH_MIN_CHARS,
} from "./anpLayers";

export interface Modality {
  key: string;
  label: string;
  /** Camadas do mapa (ANP_LAYERS) que mostram os itens da modalidade. */
  layers: readonly string[];
}

/** Abas do painel, na ordem: Todos · Bacias · Campos · Poços · Blocos · Sísmica · Dutos · Instalações. */
export const MODALITIES: readonly Modality[] = [
  { key: "bacias", label: "Bacias", layers: ["bacias"] },
  { key: "campos", label: "Campos", layers: ["campos"] },
  { key: "pocos", label: "Poços", layers: ["pocos"] },
  { key: "blocos", label: "Blocos", layers: ["blocos"] },
  { key: "sismica", label: "Sísmica", layers: ["sismica2d", "sismica3d"] },
  { key: "dutos", label: "Dutos", layers: ["dutos"] },
  { key: "instalacoes", label: "Instalações", layers: ["instalacoes"] },
];

export const ALL_TAB = "todos";
export const DEFAULT_BASIN = "Recôncavo";
/** Itens por grupo na aba "Todos" e numa aba de modalidade. */
export const ALL_TAB_LIMIT = 5;
export const TAB_LIMIT = 20;
/** Até 6 opções viram pílulas; mais que isso, uma lista com busca. */
export const MAX_PILLS = 6;

const MODALITY_KEYS = new Set(MODALITIES.map((m) => m.key));
const FILTER_PARAM = /^([a-z]+)\.([a-z_]{1,40})$/;
const MAX_VALUE = 120;

export interface SearchState {
  q: string;
  tab: string;
  bacia: string;
  /** "pocos.categoria" -> "pioneiro"; "pocos.profundidade_min" -> "500". */
  filters: Readonly<Record<string, string>>;
}

export const EMPTY_SEARCH: SearchState = { q: "", tab: ALL_TAB, bacia: DEFAULT_BASIN, filters: {} };

export function modalityLabel(key: string): string {
  return MODALITIES.find((m) => m.key === key)?.label ?? key;
}

/** "Campo de Água Grande" -> "agua grande" (igual ao normalize_name do Django). */
export function normalizeName(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^(?:campo|bacia|bloco|poco)s?(?:\s+(?:de|do|da|dos|das))?\s+/, "");
}

/** "Bacia do Recôncavo – Terra" (ou "_Terra") -> "Recôncavo": o nome do filtro Bacia. */
export function basinName(title: string): string {
  return title
    .trim()
    .replace(/^bacia\s+(?:(?:de|do|da|dos|das)\s+)?/i, "")
    .replace(/\s*(?:_|–|-)\s*(?:terra|mar)$/i, "")
    .trim();
}

/** Texto vazio (lista tudo) ou com tamanho aceito pela API. */
export function canSearch(query: string): boolean {
  const length = query.trim().replace(/\s+/g, " ").length;
  return length === 0 || (length >= SEARCH_MIN_CHARS && length <= SEARCH_MAX_CHARS);
}

function cleanValue(value: string | null): string {
  const text = (value ?? "").trim();
  return text.length <= MAX_VALUE && !/[\u0000-\u001f]/.test(text) ? text : "";
}

/** Estado da busca lido da query string da página (parâmetros desconhecidos são ignorados). */
export function parseSearchState(search: string): SearchState {
  const params = new URLSearchParams(search);
  const tab = params.get("aba") ?? "";
  const filters: Record<string, string> = {};
  for (const [name, raw] of params) {
    const match = FILTER_PARAM.exec(name);
    const value = cleanValue(raw);
    if (match && MODALITY_KEYS.has(match[1]!) && value) filters[name] = value;
  }
  return {
    q: cleanValue(params.get("busca")).slice(0, SEARCH_MAX_CHARS),
    tab: MODALITY_KEYS.has(tab) ? tab : ALL_TAB,
    bacia: cleanValue(params.get("bacia")) || DEFAULT_BASIN,
    filters,
  };
}

/** Query string da página com o estado da busca (os outros parâmetros ficam como estavam). */
export function serializeSearchState(state: SearchState, current = ""): string {
  const params = new URLSearchParams(current);
  for (const name of [...params.keys()]) {
    if (name === "busca" || name === "aba" || name === "bacia" || FILTER_PARAM.test(name))
      params.delete(name);
  }
  if (state.q.trim()) params.set("busca", state.q.trim());
  if (state.tab !== ALL_TAB) params.set("aba", state.tab);
  if (state.bacia !== DEFAULT_BASIN) params.set("bacia", state.bacia);
  for (const [name, value] of Object.entries(state.filters)) if (value) params.set(name, value);
  const text = params.toString();
  return text ? `?${text}` : "";
}

/**
 * Endereço da busca: todas as modalidades (para os contadores das abas). Numa aba, só ela traz
 * itens (foco); em "Todos", cada grupo traz os primeiros.
 */
export function searchUrl(state: SearchState, page = 1): string {
  const params = new URLSearchParams({ camadas: MODALITIES.map((m) => m.key).join(",") });
  const q = state.q.trim().replace(/\s+/g, " ");
  if (q) params.set("q", q);
  params.set("bacia", state.bacia);
  if (state.tab !== ALL_TAB) params.set("foco", state.tab);
  params.set("limite", String(state.tab === ALL_TAB ? ALL_TAB_LIMIT : TAB_LIMIT));
  if (page > 1) params.set("pagina", String(page));
  for (const [name, value] of Object.entries(state.filters)) if (value) params.set(name, value);
  return `/api/anp/busca/?${params}`;
}

/** Troca (ou remove, com valor vazio) um filtro. */
export function withFilter(state: SearchState, name: string, value: string): SearchState {
  const filters = { ...state.filters };
  if (value.trim()) filters[name] = value.trim();
  else delete filters[name];
  return { ...state, filters };
}

/** Remove os filtros de uma modalidade (ou todos) e volta a bacia ao padrão. */
export function clearFilters(state: SearchState, modality?: string): SearchState {
  const filters = Object.fromEntries(
    Object.entries(state.filters).filter(
      ([name]) => modality !== undefined && !name.startsWith(`${modality}.`),
    ),
  );
  return { ...state, filters, bacia: DEFAULT_BASIN };
}

export interface FilterChip {
  /** Parâmetros removidos ao fechar o chip. */
  names: string[];
  label: string;
}

/**
 * Chips dos filtros ativos ("Categoria: pioneiro", "Profundidade (m): 500 – 3000"), com os
 * rótulos das definições quando já carregadas e a bacia quando não é a padrão.
 */
export function activeChips(
  state: SearchState,
  defs: Readonly<Record<string, readonly AnpFilterDef[]>> = {},
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (state.bacia !== DEFAULT_BASIN) chips.push({ names: ["bacia"], label: `Bacia: ${state.bacia}` });
  const seen = new Set<string>();
  for (const name of Object.keys(state.filters)) {
    const [modality, key = ""] = name.split(".");
    const base = key.replace(/_(min|max)$/, "");
    const id = `${modality}.${base}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const def = defs[modality!]?.find((d) => d.chave === base);
    const label = def?.rotulo ?? base.replace(/_/g, " ");
    const prefix = state.tab === ALL_TAB ? `${modalityLabel(modality!)} · ` : "";
    if (key !== base || def?.tipo === "intervalo_numero" || def?.tipo === "intervalo_data") {
      const low = state.filters[`${id}_min`];
      const high = state.filters[`${id}_max`];
      const range = low && high ? `${low} – ${high}` : low ? `≥ ${low}` : `≤ ${high}`;
      chips.push({ names: [`${id}_min`, `${id}_max`], label: `${prefix}${label}: ${range}` });
    } else {
      const value = state.filters[name]!;
      const option = def?.opcoes?.find((o) => o.valor === value);
      chips.push({ names: [name], label: `${prefix}${label}: ${option?.rotulo ?? value}` });
    }
  }
  return chips;
}

/** Sem chip nenhum = nenhum filtro além da bacia padrão. */
export function hasFilters(state: SearchState): boolean {
  return state.bacia !== DEFAULT_BASIN || Object.keys(state.filters).length > 0;
}

/** Pílulas para poucas opções; lista com busca para muitas. */
export function choiceControl(options: readonly unknown[]): "pills" | "select" {
  return options.length <= MAX_PILLS ? "pills" : "select";
}

/** Total de uma modalidade (contador da aba) ou de todas ("Todos"); undefined se não veio. */
export function tabCount(groups: readonly AnpSearchGroup[] | undefined, tab: string): number | undefined {
  if (!groups) return undefined;
  if (tab === ALL_TAB) return groups.reduce((sum, group) => sum + group.total, 0);
  return groups.find((group) => group.modalidade === tab)?.total;
}

/** Grupos exibidos na lista: só a aba escolhida (ou todos os que têm itens). */
export function visibleGroups(groups: readonly AnpSearchGroup[], tab: string): AnpSearchGroup[] {
  if (tab !== ALL_TAB) return groups.filter((group) => group.modalidade === tab);
  return groups.filter((group) => group.itens.length > 0);
}

/** "Poços (128)" */
export function groupHeading(group: Pick<AnpSearchGroup, "modalidade" | "total">): string {
  return `${modalityLabel(group.modalidade)} (${group.total.toLocaleString("pt-BR")})`;
}

/** Chave única de um item (modalidade + id). */
export function itemKey(item: Pick<AnpSearchItem, "modalidade" | "id">): string {
  return `${item.modalidade}:${item.id}`;
}

/** Junta uma página nova aos itens de um grupo (sem repetir itens). */
export function appendPage(
  groups: readonly AnpSearchGroup[],
  next: readonly AnpSearchGroup[],
): AnpSearchGroup[] {
  return groups.map((group) => {
    const page = next.find((g) => g.modalidade === group.modalidade && g.itens.length);
    if (!page) return group;
    const keys = new Set(group.itens.map(itemKey));
    return {
      ...group,
      pagina: page.pagina,
      total: page.total,
      itens: [...group.itens, ...page.itens.filter((item) => !keys.has(itemKey(item)))],
    };
  });
}

/** Se ainda há itens a carregar no grupo. */
export function hasMore(group: AnpSearchGroup): boolean {
  return group.itens.length < group.total;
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

/**
 * Apelidos: nome normalizado do campo na ANP -> nome normalizado do campo no conteúdo do site,
 * para quando os dois não batem. Hoje vazio: os campos do site que existem na ANP do Recôncavo
 * (Candeias, Miranga, Taquipe, Água Grande, Buracica e Dom João) têm o mesmo nome lá; Quiambina
 * e Fazenda Mamoeiro não aparecem em nenhum dos 95 campos da ANP na bacia (conferido em
 * /api/anp/busca/), então ficam sem correspondência — assim como "Blocos em Oferta Permanente".
 */
export const SEED_FIELD_ALIASES: Readonly<Record<string, string>> = {};

export interface SeedAssociation<T> {
  field: T;
  /** "campo": o próprio item é o campo; "poco": o poço pertence ao campo (atributo campo_nome). */
  via: "campo" | "poco";
}

/**
 * Campo do conteúdo do site associado a um item da ANP: o próprio campo (pelo nome) ou o campo
 * de um poço (pelo campo_nome). Bacias, blocos, sísmica, dutos e instalações não têm.
 */
export function associatedSeedField<T extends { nome: string }>(
  item: Pick<AnpFeature, "camada" | "titulo" | "atributos">,
  fields: readonly T[],
  aliases: Readonly<Record<string, string>> = SEED_FIELD_ALIASES,
): SeedAssociation<T> | null {
  let name: string | undefined;
  let via: SeedAssociation<T>["via"];
  if (item.camada === "campos") {
    name = item.titulo;
    via = "campo";
  } else if (item.camada === "pocos") {
    name = item.atributos.find((attr) => attr.chave === "campo_nome")?.valor;
    via = "poco";
  } else return null;
  if (!name) return null;
  const key = normalizeName(name);
  const field = matchSeedField(fields, aliases[key] ?? key);
  return field ? { field, via } : null;
}
