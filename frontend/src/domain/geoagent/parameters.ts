/**
 * Entradas geológicas do Agente Geológico (aba "Register" da planilha aplicacao_ut.xlsx,
 * colunas J a W) e os 12 parâmetros que as regras Go/No-Go pontuam.
 *
 * Os nomes das categorias ficam como na planilha (em inglês), porque as regras comparam
 * exatamente esses textos. Os rótulos em português servem só para a tela.
 */

/** Entradas numéricas: valor único ou faixa (ex.: "11 a 15" na planilha). */
export const NUMERIC_KEYS = [
  "profundidadeM",
  "porosidadePct",
  "permeabilidadeMd",
  "espessuraReservatorioM",
  "seloEspessuraM",
  "grauApi",
  "viscosidadeCp",
] as const;

export const CATEGORICAL_KEYS = [
  "fluido",
  "seloLitologia",
  "reservatorioLitologia",
  "informacaoCriticaSelo",
  "falhas",
  "fraturas",
] as const;

export type NumericKey = (typeof NUMERIC_KEYS)[number];
export type CategoricalKey = (typeof CATEGORICAL_KEYS)[number];
export type InputKey = NumericKey | CategoricalKey;

export interface Range {
  min: number;
  max: number;
}

export type NumericInput = number | Range;

/** O que se sabe do reservatório. Chave ausente = dado desconhecido. */
export type GeoInputs = Partial<Record<NumericKey, NumericInput>> & Partial<Record<CategoricalKey, string>>;

/** Um reservatório completo (o que as regras avaliam): um valor para cada entrada. */
export type GeoSample = Record<NumericKey, number> & Record<CategoricalKey, string>;

export const isRange = (value: unknown): value is Range =>
  typeof value === "object" && value !== null && "min" in value && "max" in value;

export interface InputDefinition {
  key: InputKey;
  label: string;
  unit?: string;
  /** Categorias aceitas no formulário (para as categóricas). */
  options?: readonly string[];
  /** Escala logarítmica nos modelos (permeabilidade, viscosidade, espessuras). */
  log?: boolean;
  /** Limites físicos usados ao amostrar. */
  bounds?: readonly [number, number];
}

export const FLUIDS = ["oleo", "gas", "oleo_gas"] as const;

/** Rótulos em português das categorias da planilha. */
export const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  oleo: "Óleo",
  gas: "Gás",
  oleo_gas: "Óleo e gás",
  Shale: "Folhelho",
  Siltstone: "Siltito",
  Sandstone: "Arenito",
  Conglomerate: "Conglomerado",
  Calcilutite: "Calcilutito",
  Claystone: "Argilito",
  Salt: "Sal",
  Anhydrite: "Anidrita",
  "Magmatic not fractured": "Magmática não fraturada",
  Carbonate: "Carbonato",
  Limestone: "Calcário",
  Dolemite: "Dolomito",
  "Blanket Sands": "Areias em lençol",
  Unfaulted: "Sem falhas",
  "Cap Rock faulted": "Selo falhado",
  "Reservoir Rock faulted": "Reservatório falhado",
  "No fracture": "Sem fraturas",
  Fracture: "Fraturado",
  No: "Não",
  Yes: "Sim",
};

export const categoryLabel = (value: string | undefined): string =>
  value === undefined ? "—" : (CATEGORY_LABELS[value] ?? value);

const SEAL_LITHOLOGIES = [
  "Shale",
  "Siltstone",
  "Sandstone",
  "Conglomerate",
  "Calcilutite",
  "Claystone",
  "Salt",
  "Anhydrite",
  "Magmatic not fractured",
] as const;

const RESERVOIR_LITHOLOGIES = [
  "Sandstone",
  "Shale",
  "Siltstone",
  "Conglomerate",
  "Carbonate",
  "Limestone",
  "Dolemite",
] as const;

export const INPUTS: readonly InputDefinition[] = [
  { key: "profundidadeM", label: "Profundidade", unit: "m", log: true, bounds: [100, 5000] },
  { key: "porosidadePct", label: "Porosidade", unit: "%", bounds: [1, 40] },
  { key: "permeabilidadeMd", label: "Permeabilidade", unit: "mD", log: true, bounds: [0.001, 10000] },
  {
    key: "espessuraReservatorioM",
    label: "Espessura do reservatório",
    unit: "m",
    log: true,
    bounds: [0.5, 500],
  },
  { key: "seloEspessuraM", label: "Espessura do selo", unit: "m", log: true, bounds: [0.5, 500] },
  { key: "grauApi", label: "Grau API", unit: "°API", bounds: [10, 70] },
  { key: "viscosidadeCp", label: "Viscosidade", unit: "cP", log: true, bounds: [0.005, 5000] },
  { key: "fluido", label: "Fluido", options: FLUIDS },
  { key: "seloLitologia", label: "Litologia do selo", options: SEAL_LITHOLOGIES },
  { key: "reservatorioLitologia", label: "Litologia do reservatório", options: RESERVOIR_LITHOLOGIES },
  { key: "informacaoCriticaSelo", label: "Problema relatado no selo", options: ["No", "Yes"] },
  { key: "falhas", label: "Falhas", options: ["Unfaulted", "Cap Rock faulted", "Reservoir Rock faulted"] },
  { key: "fraturas", label: "Fraturas", options: ["No fracture", "Fracture"] },
];

export const INPUT_BY_KEY: Readonly<Record<InputKey, InputDefinition>> = Object.fromEntries(
  INPUTS.map((d) => [d.key, d]),
) as Record<InputKey, InputDefinition>;

/** Os 12 parâmetros de geologia pontuados (na ordem da planilha). */
export const PARAMETER_IDS = [
  "seloLitologia",
  "reservatorioLitologia",
  "falhas",
  "fraturas",
  "seloEspessura",
  "espessuraReservatorio",
  "porosidade",
  "profundidade",
  "permeabilidade",
  "viscosidade",
  "grauApi",
  "fluido",
] as const;

export type ParameterId = (typeof PARAMETER_IDS)[number];

export const PARAMETER_LABELS: Readonly<Record<ParameterId, string>> = {
  seloLitologia: "Litologia do selo",
  reservatorioLitologia: "Litologia do reservatório",
  falhas: "Falhas",
  fraturas: "Fraturas",
  seloEspessura: "Espessura do selo",
  espessuraReservatorio: "Espessura do reservatório",
  porosidade: "Porosidade",
  profundidade: "Profundidade",
  permeabilidade: "Permeabilidade",
  viscosidade: "Viscosidade",
  grauApi: "Grau API",
  fluido: "Tipo de fluido",
};

/** Formata uma entrada para exibição ("12,5 m", "10 a 15 %", "Arenito"). */
export function formatInput(key: InputKey, value: NumericInput | string | undefined): string {
  if (value === undefined) return "desconhecido";
  if (typeof value === "string") return categoryLabel(value);
  const unit = INPUT_BY_KEY[key].unit;
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  const text = isRange(value) ? `${fmt(value.min)} a ${fmt(value.max)}` : fmt(value);
  return unit ? `${text} ${unit}` : text;
}

/**
 * Lê o texto digitado num campo numérico: "12,5", "1.448" (milhar), "10 a 15" ou "10-15"
 * (faixa). Texto vazio = desconhecido (undefined); texto inválido = null.
 */
export function parseNumericInput(text: string): NumericInput | undefined | null {
  const clean = text.trim();
  if (!clean) return undefined;
  const toNumber = (s: string): number => {
    if (s.includes(",")) return Number(s.replace(/\./g, "").replace(",", "."));
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ""));
    return Number(s);
  };
  const parts = clean.split(/\s*(?:a|até|–|—|-(?=\s*\d))\s*/i).filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  const values = parts.map((p) => toNumber(p.trim()));
  if (values.some((v) => !Number.isFinite(v) || v < 0)) return null;
  if (values.length === 1) return values[0]!;
  const [a, b] = values as [number, number];
  return a === b ? a : { min: Math.min(a, b), max: Math.max(a, b) };
}

/** Texto de uma entrada numérica para o campo do formulário. */
export const numericInputText = (value: NumericInput | undefined): string =>
  value === undefined
    ? ""
    : isRange(value)
      ? `${value.min.toLocaleString("pt-BR")} a ${value.max.toLocaleString("pt-BR")}`
      : value.toLocaleString("pt-BR", { useGrouping: false, maximumFractionDigits: 4 });
