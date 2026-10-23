/**
 * Modelo do Simulador de Screening Multicritério (cálculo puro, sem DOM).
 *
 * Cada tecnologia de uso do subsolo (CCUS, hidrogênio, armazenamento de gás,
 * CAES, EOR...) tem notas-base de 0 a 100 em oito critérios. O usuário dá um
 * peso a cada critério e escolhe o campo avaliado; a aderência final é a média
 * das notas ponderada pelos pesos. Alguns ajustes dependem do campo:
 *   - CCUS em reservatório raso (< 800 m) perde pontos: o CO2 não chega ao
 *     estado supercrítico;
 *   - armazenamento de gás (UGS) em campo de gás ganha pontos de infraestrutura.
 */

/** Os oito critérios, na ordem usada pelos sliders e pelo radar. */
export const CRITERIA = [
  { key: "geologiaSelo", label: "Geologia/Selo" },
  { key: "viabilidadeTecnica", label: "Engenharia" },
  { key: "superficieDutos", label: "Superfície" },
  { key: "meioAmbiente", label: "Meio Ambiente" },
  { key: "segurancaRiscos", label: "Segurança" },
  { key: "aspectosSociais", label: "Social" },
  { key: "economiaCapex", label: "Economia" },
  { key: "regulacaoMarco", label: "Regulação" },
];

/** Pesos iniciais (iguais aos valores iniciais dos sliders em pced.html). */
export const DEFAULT_WEIGHTS = Object.freeze({
  geologiaSelo: 90,
  viabilidadeTecnica: 85,
  superficieDutos: 80,
  meioAmbiente: 90,
  segurancaRiscos: 85,
  aspectosSociais: 75,
  economiaCapex: 70,
  regulacaoMarco: 80,
});

/** Profundidade usada quando o campo avaliado não é encontrado. */
const DEFAULT_DEPTH_M = 1500;
/** Abaixo desta profundidade o CO2 não fica supercrítico. */
const CCUS_MIN_DEPTH_M = 800;
/** Nota usada quando a tecnologia não tem valor para um critério. */
const MISSING_CRITERION_SCORE = 70;
/** Peso usado quando um critério não tem peso definido. */
const MISSING_WEIGHT = 50;

/**
 * @typedef {object} Technology
 * @property {string} id
 * @property {string} nome
 * @property {Record<string, number>} criteriosBase
 *
 * @typedef {Technology & { finalScore: number, adjustedCriteria: Record<string, number> }} ScoredTechnology
 */

export class ScreeningModel {
  /**
   * @param {{ technologies: Technology[], fields: any[], selectedField?: string, weights?: Record<string, number> }} options
   */
  constructor({ technologies, fields, selectedField = "miranga", weights = DEFAULT_WEIGHTS }) {
    this.technologies = technologies;
    this.fields = fields;
    this.selectedField = selectedField; // padrão: campo com alto potencial para CCUS
    this.weights = { ...weights };
  }

  /**
   * Muda o peso de um critério.
   * @param {string} key
   * @param {number} value
   */
  setWeight(key, value) {
    this.weights[key] = value;
  }

  /** @param {string} fieldId */
  selectField(fieldId) {
    this.selectedField = fieldId;
  }

  /** @returns {any | undefined} Campo avaliado. */
  get field() {
    return this.fields.find((f) => f.id === this.selectedField);
  }

  /**
   * Notas de uma tecnologia ajustadas para o campo avaliado.
   * @param {Technology} tech
   * @param {any | undefined} field
   * @returns {Record<string, number>}
   */
  static adjustCriteria(tech, field) {
    const depth = field ? field.anpData.profundidadeMediaM : DEFAULT_DEPTH_M;
    const isGas = Boolean(field) && field.tipo === "gas";
    const adjusted = { ...tech.criteriosBase };

    if (tech.id === "ccus" && depth < CCUS_MIN_DEPTH_M) {
      adjusted.geologiaSelo -= 25;
      adjusted.viabilidadeTecnica -= 20;
    }
    if (tech.id === "ugs" && isGas) {
      adjusted.superficieDutos = 98;
      adjusted.viabilidadeTecnica = 96;
    }
    return adjusted;
  }

  /**
   * Média ponderada das notas, arredondada (sempre entre 0 e 100).
   *
   * Só valores ausentes recebem o padrão: peso 0 tira o critério da conta e nota 0
   * continua 0. O mesmo peso entra no numerador e no total, senão a "média"
   * passaria de 100%.
   * @param {Record<string, number>} criteria
   * @param {Record<string, number>} weights
   * @returns {number}
   */
  static weightedScore(criteria, weights) {
    let weightedSum = 0;
    let totalWeight = 0;
    for (const key of Object.keys(weights)) {
      const weight = weights[key] ?? MISSING_WEIGHT;
      weightedSum += (criteria[key] ?? MISSING_CRITERION_SCORE) * weight;
      totalWeight += weight;
    }
    return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  }

  /**
   * Calcula a aderência de todas as tecnologias, da maior para a menor.
   * @returns {ScoredTechnology[]}
   */
  compute() {
    const field = this.field;
    return this.technologies
      .map((tech) => {
        const adjustedCriteria = ScreeningModel.adjustCriteria(tech, field);
        return {
          ...tech,
          finalScore: ScreeningModel.weightedScore(adjustedCriteria, this.weights),
          adjustedCriteria,
        };
      })
      .sort((a, b) => b.finalScore - a.finalScore);
  }

  /**
   * Faixa de cor da nota (usada no ranking).
   * @param {number} score
   * @returns {"high" | "mid" | "low"}
   */
  static scoreBand(score) {
    if (score >= 80) return "high";
    if (score >= 70) return "mid";
    return "low";
  }

  /**
   * Rótulo da posição no ranking.
   * @param {number} rank Posição a partir de 0.
   * @returns {string}
   */
  static rankLabel(rank) {
    if (rank === 0) return "1º · Recomendação Principal";
    if (rank === 1) return "2º · Alternativa";
    if (rank === 2) return "3º · Alternativa";
    return `${rank + 1}ª Posição`;
  }
}
