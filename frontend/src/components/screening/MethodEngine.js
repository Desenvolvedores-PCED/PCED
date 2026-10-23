/**
 * Motor do método de screening de Câmara & Gálvez-Martos (2022), "Decision-Making
 * Method for Application of Underground Technologies in Porous Geological Reservoirs".
 *
 * Dois tipos de parâmetro, como no artigo:
 *   - Go/No-Go: o valor do campo é comparado às faixas da literatura de cada
 *     tecnologia. Dentro da faixa = 1; na faixa de incerteza = 0,5 (o artigo usa 0,5
 *     quando a literatura não dá limiar seguro, comum nas tecnologias prospectivas);
 *     fora = 0, e a tecnologia é ELIMINADA para aquele campo. Valor ausente também
 *     vale 0,5 e aparece como lacuna de dados (nunca inventamos o valor).
 *   - Desempenho: não elimina; compara os campos entre si. O melhor recebe 1 e os
 *     demais, a proporção em relação a ele.
 *
 * Cálculo puro (sem DOM): recebe o catálogo (parâmetros e referências) e os campos.
 */

/** Resultado de um parâmetro Go/No-Go ou de desempenho. */
export const STATUS = Object.freeze({
  PASS: "aprovado",
  UNCERTAIN: "incerto",
  FAIL: "reprovado",
  MISSING: "sem_dado",
  PERFORMANCE: "desempenho",
});

/** Pontuação de cada resultado (escala 0–1 do artigo). */
export const STATUS_SCORE = Object.freeze({
  [STATUS.PASS]: 1,
  [STATUS.UNCERTAIN]: 0.5,
  [STATUS.FAIL]: 0,
  [STATUS.MISSING]: 0.5,
});

/** Rótulos dos valores categóricos (tipo de fluido do campo). */
const CATEGORY_LABELS = { oleo: "óleo", gas: "gás", transicao: "transição", opc: "bloco exploratório" };

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isNil = (value) => value === null || value === undefined;

/**
 * Lê um valor do campo pelo caminho do catálogo, ex.: "anpData.profundidadeMediaM".
 * Caminhos unidos por "+" são somados; se algum faltar, o resultado é ausente.
 * @param {any} field
 * @param {string} origin
 * @returns {number | string | undefined}
 */
export function readValue(field, origin) {
  const read = (path) => path.split(".").reduce((obj, key) => (isNil(obj) ? undefined : obj[key]), field);
  const parts = origin.split("+").map((p) => read(p.trim()));
  if (parts.length === 1) return parts[0] ?? undefined;
  return parts.every(isNumber) ? parts.reduce((sum, v) => sum + v, 0) : undefined;
}

/**
 * Se o valor atende à faixa ({min, max}) ou à lista de categorias aceitas.
 * @param {number | string} value
 * @param {{ min?: number, max?: number } | string[] | undefined} criterion
 */
export function meets(value, criterion) {
  if (isNil(criterion)) return false;
  if (Array.isArray(criterion)) return criterion.includes(value);
  if (!isNumber(value)) return false;
  if (!isNil(criterion.min) && value < criterion.min) return false;
  if (!isNil(criterion.max) && value > criterion.max) return false;
  return true;
}

/**
 * Classifica o valor do campo segundo uma regra Go/No-Go.
 * @param {{ aprova: any, incerto?: any }} rule
 * @param {number | string | undefined} value
 * @returns {string} Um dos STATUS.
 */
export function evaluateRule(rule, value) {
  if (value === undefined || value === null || value === "") return STATUS.MISSING;
  if (meets(value, rule.aprova)) return STATUS.PASS;
  if (meets(value, rule.incerto)) return STATUS.UNCERTAIN;
  return STATUS.FAIL;
}

/**
 * Texto do critério, ex.: "≥ 800 e ≤ 2.500 m" ou "gás".
 * @param {{ min?: number, max?: number } | string[] | undefined} criterion
 * @param {string} [unit]
 */
export function describeCriterion(criterion, unit = "") {
  if (isNil(criterion)) return "";
  if (Array.isArray(criterion)) return criterion.map((c) => CATEGORY_LABELS[c] ?? c).join(", ");
  const fmt = (n) => n.toLocaleString("pt-BR");
  const parts = [];
  if (!isNil(criterion.min)) parts.push(`≥ ${fmt(criterion.min)}`);
  if (!isNil(criterion.max)) parts.push(`≤ ${fmt(criterion.max)}`);
  return `${parts.join(" e ")}${unit ? ` ${unit}` : ""}`;
}

/** Valor formatado para exibição (categorias com rótulo, números no padrão brasileiro). */
export function formatValue(value, unit = "") {
  if (value === undefined || value === null || value === "") return "sem dado";
  if (isNumber(value)) return `${value.toLocaleString("pt-BR")}${unit ? ` ${unit}` : ""}`;
  return CATEGORY_LABELS[value] ?? String(value);
}

/**
 * Notas de desempenho de um parâmetro para todos os campos (melhor = 1).
 * "maior": nota = valor / maior valor. "menor": nota = menor valor positivo / valor; valor
 * 0 (ex.: bloco exploratório sem poços) recebe 1, mas não vira a régua dos demais — senão
 * todos os campos produtores ficariam perto de zero.
 * @param {{ origem: string, sentido: string }} parameter
 * @param {any[]} fields
 * @returns {Map<string, number>} id do campo -> nota (campos sem dado ficam de fora)
 */
export function performanceScores(parameter, fields) {
  const values = fields
    .map((f) => [f.id, readValue(f, parameter.origem)])
    .filter(([, v]) => isNumber(v) && v >= 0);
  const scores = new Map();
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

/**
 * @typedef {object} Evaluation Resultado de um parâmetro para uma tecnologia num campo.
 * @property {string} parametro id do parâmetro
 * @property {string} nome
 * @property {string} tema critério (tema) do screening
 * @property {string} tipo "gng" ou "desempenho"
 * @property {string} valor valor do campo formatado
 * @property {number} score 0–1
 * @property {string} status um dos STATUS
 * @property {string} criterio texto da faixa aceita
 * @property {string} [incerto] texto da faixa de incerteza
 * @property {string} [nota] justificativa da regra
 * @property {string} [fonte] citação da referência
 */

export class MethodEngine {
  /**
   * @param {{ parameters?: any[], references?: any[], fields?: any[] }} catalog
   */
  constructor({ parameters = [], references = [], fields = [] } = {}) {
    this.parameters = new Map(parameters.map((p) => [p.id, p]));
    this.references = new Map(references.map((r) => [r.id, r]));
    this.fields = fields;
    // Desempenho depende de todos os campos: calcula uma vez por parâmetro
    this.performance = new Map(
      parameters.filter((p) => p.tipo === "desempenho").map((p) => [p.id, performanceScores(p, fields)]),
    );
  }

  /** Citação de uma referência pelo id (ou o próprio id, se não estiver no catálogo). */
  citation(refId) {
    return refId ? (this.references.get(refId)?.citacao ?? refId) : undefined;
  }

  /**
   * Avalia uma tecnologia num campo.
   * @param {{ regras?: any[] }} tech
   * @param {any | undefined} field
   * @returns {{ evaluations: Evaluation[], byTheme: Record<string, number[]>, eliminated: boolean, reasons: Evaluation[] }}
   */
  evaluate(tech, field) {
    const evaluations = [];
    if (field) {
      for (const rule of tech.regras ?? []) {
        const param = this.parameters.get(rule.parametro);
        if (!param) continue; // regra de parâmetro fora do catálogo: ignorada
        const status = evaluateRule(rule, readValue(field, param.origem));
        evaluations.push({
          parametro: param.id,
          nome: param.nome,
          tema: param.tema,
          tipo: "gng",
          valor: formatValue(readValue(field, param.origem), param.unidade),
          score: STATUS_SCORE[status],
          status,
          criterio: describeCriterion(rule.aprova, param.unidade),
          incerto: rule.incerto ? describeCriterion(rule.incerto, param.unidade) : undefined,
          nota: rule.nota,
          fonte: this.citation(rule.fonte),
        });
      }
      for (const [id, scores] of this.performance) {
        if (!scores.has(field.id)) continue;
        const param = this.parameters.get(id);
        evaluations.push({
          parametro: id,
          nome: param.nome,
          tema: param.tema,
          tipo: "desempenho",
          valor: formatValue(readValue(field, param.origem), param.unidade),
          score: scores.get(field.id),
          status: STATUS.PERFORMANCE,
          criterio: param.sentido === "menor" ? "quanto menor, melhor" : "quanto maior, melhor",
          nota: param.descricao,
          fonte: this.citation("camara2022"),
        });
      }
    }

    const byTheme = {};
    evaluations.forEach((e) => (byTheme[e.tema] ??= []).push(e.score));
    const reasons = evaluations.filter((e) => e.status === STATUS.FAIL);
    return { evaluations, byTheme, eliminated: reasons.length > 0, reasons };
  }
}
