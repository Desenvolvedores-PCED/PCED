/**
 * Como a gaveta mostra um item da ANP (lógica pura, sem DOM).
 *
 * Um clique no mapa pode acertar várias camadas ao mesmo tempo (poço + campo + bacia). A gaveta
 * abre o item mais específico e lista os outros em "Também neste ponto". Para cada camada há um
 * "perfil": o selo do cabeçalho, os atributos que formam o subtítulo e os que vão para a grade
 * de destaques; o resto vai para o card de detalhes, na ordem em que o Django mandou.
 */

import type { AnpAttribute, AnpFeature } from "./anpLayers";

/** Do mais específico para o mais geral; camadas fora da lista vêm depois, na ordem recebida. */
export const SPECIFICITY: readonly string[] = [
  "pocos",
  "campos",
  "blocos",
  "instalacoes",
  "dutos",
  "sismica3d",
  "sismica2d",
  "bacias",
];

function rank(camada: string): number {
  const index = SPECIFICITY.indexOf(camada);
  return index === -1 ? SPECIFICITY.length : index;
}

/** Itens do mais específico para o mais geral (estável: empates mantêm a ordem recebida). */
export function sortBySpecificity<T extends Pick<AnpFeature, "camada">>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item.camada) - rank(b.item.camada) || a.index - b.index)
    .map(({ item }) => item);
}

interface LayerProfile {
  /** Nome curto no selo ("Poço • ANP / GeoMaps"). */
  badge: string;
  /** Classe do selo (cores já existentes no site). */
  badgeClass: string;
  /** Atributos do subtítulo, unidos por " • ". */
  subtitle: readonly string[];
  /** Atributos da grade de destaques (StatBox), com rótulo curto. */
  stats: readonly { chave: string; label: string }[];
}

const PROFILES: Record<string, LayerProfile> = {
  pocos: {
    badge: "Poço",
    badgeClass: "badge-oil",
    subtitle: ["campo_nome", "bacia_nome"],
    stats: [
      { chave: "profundidade", label: "Profundidade (m)" },
      { chave: "lamina_agua", label: "Lâmina d'água (m)" },
      { chave: "categoria", label: "Categoria" },
      { chave: "nome_ambiente", label: "Ambiente" },
    ],
  },
  campos: {
    badge: "Campo",
    badgeClass: "badge-oil",
    subtitle: ["OPERADOR_C", "NOM_BACIA"],
    stats: [
      { chave: "ETAPA", label: "Etapa" },
      { chave: "FLUIDO_PRI", label: "Fluido principal" },
      { chave: "AREA", label: "Área (km²)" },
      { chave: "DAT_DESCOB", label: "Descoberta" },
    ],
  },
  blocos: {
    badge: "Bloco",
    badgeClass: "badge-opc",
    subtitle: ["OPERADOR_C", "NOM_BACIA"],
    stats: [
      { chave: "RODADA", label: "Rodada" },
      { chave: "AREA_TOTAL", label: "Área (km²)" },
      { chave: "NUM_DESCOB", label: "Descobertas" },
    ],
  },
  bacias: {
    badge: "Bacia",
    badgeClass: "badge-gas",
    subtitle: [],
    stats: [{ chave: "situacao", label: "Ambiente" }],
  },
};

const FALLBACK_PROFILE: Omit<LayerProfile, "badge"> = { badgeClass: "badge-method", subtitle: [], stats: [] };

export interface FeatureLayout {
  badge: string;
  badgeClass: string;
  subtitle: string;
  stats: { label: string; value: string }[];
  details: AnpAttribute[];
}

/** Valor de um atributo, ou undefined se a ANP não mandou. */
export function attributeValue(item: AnpFeature, chave: string): string | undefined {
  return item.atributos.find((attr) => attr.chave === chave)?.valor;
}

/** Selo, subtítulo, destaques e demais atributos de um item na gaveta. */
export function featureLayout(item: AnpFeature, source = "ANP / GeoMaps"): FeatureLayout {
  const profile = PROFILES[item.camada] ?? { badge: item.tipo, ...FALLBACK_PROFILE };
  const used = new Set([...profile.subtitle, ...profile.stats.map((s) => s.chave)]);
  return {
    badge: `${profile.badge} • ${source}`,
    badgeClass: profile.badgeClass,
    subtitle: profile.subtitle
      .map((chave) => attributeValue(item, chave))
      .filter((value): value is string => Boolean(value))
      .join(" • "),
    stats: profile.stats.map(({ chave, label }) => ({ label, value: attributeValue(item, chave) ?? "—" })),
    details: item.atributos.filter((attr) => !used.has(attr.chave)),
  };
}

/** Pergunta enviada ao assistente pelo botão "Consultar IA" da gaveta. */
export function assistantQuestion(item: AnpFeature): string {
  const field = attributeValue(item, "campo_nome") ?? attributeValue(item, "NOM_CAMPO");
  const basin = attributeValue(item, "bacia_nome") ?? attributeValue(item, "NOM_BACIA");
  const where = [field && `campo ${field}`, basin && `bacia ${basin}`].filter(Boolean).join(", ");
  switch (item.camada) {
    case "pocos":
      return `Explique o que se sabe sobre o poço ${item.titulo}${where ? ` (${where})` : ""}: objetivo, profundidade, ambiente e importância para a bacia.`;
    case "campos":
      return `Explique os aspectos técnicos, o histórico de produção e a situação atual do campo ${item.titulo}${basin ? ` (bacia ${basin})` : ""}.`;
    default:
      return `Explique o que é o item "${item.titulo}" (${item.tipo}) da ANP${where ? `, em ${where}` : ""}, e qual sua relevância para a Bacia do Recôncavo.`;
  }
}
