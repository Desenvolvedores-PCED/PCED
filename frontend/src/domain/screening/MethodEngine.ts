/**
 * Motor do método de screening de Câmara & Gálvez-Martos (2022), "Decision-Making
 * Method for Application of Underground Technologies in Porous Geological Reservoirs".
 *
 * Dois tipos de parâmetro, como no artigo:
 *   - Go/No-Go: o valor do campo é comparado às faixas da literatura de cada tecnologia.
 *     Dentro da faixa = 1; na faixa de incerteza = 0,5 (o artigo usa 0,5 quando a
 *     literatura não dá limiar seguro, comum nas tecnologias prospectivas); fora = 0, e a
 *     tecnologia é ELIMINADA para aquele campo. Valor ausente também vale 0,5 e aparece como
 *     lacuna de dados (nunca inventamos o valor).
 *   - Desempenho: não elimina; compara os campos entre si. O melhor recebe 1 e os demais,
 *     a proporção em relação a ele.
 *
 * Cálculo puro (sem DOM nem React): recebe o catálogo (parâmetros e referências) e os campos.
 */

import type {
  CriterionKey,
  Criterion,
  Field,
  GoNoGoRule,
  ScreeningParameter,
  ScreeningReference,
  ScreeningTechnology,
} from "@/types/api";

/** Resultado de um parâmetro Go/No-Go ou de desempenho. */
export const STATUS = {
  PASS: "aprovado",
  UNCERTAIN: "incerto",
  FAIL: "reprovado",
  MISSING: "sem_dado",
  PERFORMANCE: "desempenho",
} as const;

export type Status = (typeof STATUS)[keyof typeof STATUS];
export type GoNoGoStatus = Exclude<Status, "desempenho">;

/** Pontuação de cada resultado Go/No-Go (escala 0–1 do artigo). */
export const STATUS_SCORE: Record<GoNoGoStatus, number> = {
  aprovado: 1,
  incerto: 0.5,
  reprovado: 0,
  sem_dado: 0.5,
};

/** Rótulos dos valores categóricos (tipo de fluido do campo). */
const CATEGORY_LABELS: Record<string, string> = {
  oleo: "óleo",
  gas: "gás",
  transicao: "transição",
  opc: "bloco exploratório",
};

type Value = number | string | undefined;

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isNil = (value: unknown): value is null | undefined => value === null || value === undefined;

/**
 * Lê um valor do campo pelo caminho do catálogo, ex.: "anpData.profundidadeMediaM".
 * Caminhos unidos por "+" são somados; se algum faltar, o resultado é ausente.
 */
export function readValue(field: Field, origin: string): Value {
  const read = (path: string): unknown =>
    path
      .split(".")
      .reduce<unknown>((obj, key) => (isNil(obj) ? undefined : (obj as Record<string, unknown>)[key]), field);
  const parts = origin.split("+").map((p) => read(p.trim()));
  if (parts.length === 1) {
    const only = parts[0];
    return isNumber(only) || typeof only === "string" ? only : undefined;
  }
  return parts.every(isNumber) ? parts.reduce((sum, v) => sum + v, 0) : undefined;
}

/** Se o valor atende à faixa ({min, max}) ou à lista de categorias aceitas. */
export function meets(value: Value, criterion: Criterion | undefined): boolean {
  if (isNil(criterion)) return false;
  if (Array.isArray(criterion)) return typeof value === "string" && criterion.includes(value);
  if (!isNumber(value)) return false;
  if (!isNil(criterion.min) && value < criterion.min) return false;
  if (!isNil(criterion.max) && value > criterion.max) return false;
  return true;
}

/** Classifica o valor do campo segundo uma regra Go/No-Go. */
export function evaluateRule(rule: Pick<GoNoGoRule, "aprova" | "incerto">, value: Value): GoNoGoStatus {
  if (value === undefined || value === "") return STATUS.MISSING;
  if (meets(value, rule.aprova)) return STATUS.PASS;
  if (meets(value, rule.incerto)) return STATUS.UNCERTAIN;
  return STATUS.FAIL;
}

/** Texto do critério, ex.: "≥ 800 e ≤ 2.500 m" ou "gás". */
export function describeCriterion(criterion: Criterion | undefined, unit = ""): string {
  if (isNil(criterion)) return "";
  if (Array.isArray(criterion)) return criterion.map((c) => CATEGORY_LABELS[c] ?? c).join(", ");
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  const parts: string[] = [];
  if (!isNil(criterion.min)) parts.push(`≥ ${fmt(criterion.min)}`);
  if (!isNil(criterion.max)) parts.push(`≤ ${fmt(criterion.max)}`);
  return `${parts.join(" e ")}${unit ? ` ${unit}` : ""}`;
}

/** Valor formatado para exibição (categorias com rótulo, números no padrão brasileiro). */
export function formatValue(value: Value, unit = ""): string {
  if (value === undefined || value === "") return "sem dado";
  if (isNumber(value)) return `${value.toLocaleString("pt-BR")}${unit ? ` ${unit}` : ""}`;
  return CATEGORY_LABELS[value] ?? value;
}

/**
 * Notas de desempenho de um parâmetro para todos os campos (melhor = 1).
 * "maior": nota = valor / maior valor. "menor": nota = menor valor positivo / valor; valor
 * 0 (ex.: bloco exploratório sem poços) recebe 1, mas não vira a régua dos demais — senão
 * todos os campos produtores ficariam perto de zero.
 * @returns id do campo -> nota (campos sem dado ficam de fora)
 */
export function performanceScores(
  parameter: Pick<ScreeningParameter, "origem" | "sentido">,
  fields: Field[],
): Map<string, number> {
  const values = fields
    .map((f) => [f.id, readValue(f, parameter.origem)] as const)
    .filter((entry): entry is readonly [string, number] => isNumber(entry[1]) && entry[1] >= 0);
  const scores = new Map<string, number>();
  if (!values.length) return scores;
  const nums = values.map(([, v]) => v);
  if (parameter.sentido === "menor") {
    const positives = nums.filter((v) => v > 0);
    const best = positives.length ? Math.min(...positives) : 0;
    values.forEach(([id, v]) => scores.set(id, v === 0 ? 1 : best / v));
  } else {
    const best = Math.max(...nums);
    values.forEach(([id, v]) => scores.set(id, best > 0 ? v / best : 1));
  }
  return scores;
}

/** Resultado de um parâmetro para uma tecnologia num campo. */
export interface Evaluation {
  parametro: string;
  nome: string;
  tema: CriterionKey;
  tipo: "gng" | "desempenho";
  /** Valor do campo formatado. */
  valor: string;
  /** Nota 0–1. */
  score: number;
  status: Status;
  /** Texto da faixa aceita. */
  criterio: string;
  /** Texto da faixa de incerteza. */
  incerto?: string;
  /** Justificativa da regra. */
  nota?: string;
  /** Citação da referência. */
  fonte?: string;
}

export interface TechnologyEvaluation {
  evaluations: Evaluation[];
  /** Notas 0–1 dos parâmetros, agrupadas por tema. */
  byTheme: Partial<Record<CriterionKey, number[]>>;
  eliminated: boolean;
  reasons: Evaluation[];
}

export class MethodEngine {
  private readonly parameters: Map<string, ScreeningParameter>;
  private readonly references: Map<string, ScreeningReference>;
  /** Desempenho depende de todos os campos: calculado uma vez por parâmetro. */
  private readonly performance: Map<string, Map<string, number>>;

  constructor({
    parameters = [],
    references = [],
    fields = [],
  }: { parameters?: ScreeningParameter[]; references?: ScreeningReference[]; fields?: Field[] } = {}) {
    this.parameters = new Map(parameters.map((p) => [p.id, p]));
    this.references = new Map(references.map((r) => [r.id, r]));
    this.performance = new Map(
      parameters.filter((p) => p.tipo === "desempenho").map((p) => [p.id, performanceScores(p, fields)]),
    );
  }

  /** Citação de uma referência pelo id (ou o próprio id, se não estiver no catálogo). */
  citation(refId: string | undefined): string | undefined {
    return refId ? (this.references.get(refId)?.citacao ?? refId) : undefined;
  }

  /** Avalia uma tecnologia num campo. */
  evaluate(tech: Pick<ScreeningTechnology, "regras">, field: Field | undefined): TechnologyEvaluation {
    const evaluations: Evaluation[] = [];
    if (field) {
      for (const rule of tech.regras ?? []) {
        const param = this.parameters.get(rule.parametro);
        if (!param) continue; // regra de parâmetro fora do catálogo: ignorada
        const value = readValue(field, param.origem);
        const status = evaluateRule(rule, value);
        evaluations.push({
          parametro: param.id,
          nome: param.nome,
          tema: param.tema,
          tipo: "gng",
          valor: formatValue(value, param.unidade),
          score: STATUS_SCORE[status],
          status,
          criterio: describeCriterion(rule.aprova, param.unidade),
          incerto: rule.incerto ? describeCriterion(rule.incerto, param.unidade) : undefined,
          nota: rule.nota,
          fonte: this.citation(rule.fonte),
        });
      }
      for (const [id, scores] of this.performance) {
        const score = scores.get(field.id);
        const param = this.parameters.get(id);
        if (score === undefined || !param) continue;
        evaluations.push({
          parametro: id,
          nome: param.nome,
          tema: param.tema,
          tipo: "desempenho",
          valor: formatValue(readValue(field, param.origem), param.unidade),
          score,
          status: STATUS.PERFORMANCE,
          criterio: param.sentido === "menor" ? "quanto menor, melhor" : "quanto maior, melhor",
          nota: param.descricao,
          fonte: this.citation("camara2022"),
        });
      }
    }

    const byTheme: Partial<Record<CriterionKey, number[]>> = {};
    evaluations.forEach((e) => (byTheme[e.tema] ??= []).push(e.score));
    const reasons = evaluations.filter((e) => e.status === STATUS.FAIL);
    return { evaluations, byTheme, eliminated: reasons.length > 0, reasons };
  }
}
