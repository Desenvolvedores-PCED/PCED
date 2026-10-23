/**
 * Modelo do Simulador de Screening Multicritério (cálculo puro, sem DOM).
 *
 * Segue a fase 1 (Screening) do método de Câmara & Gálvez-Martos (2022):
 *   1. regras Go/No-Go eliminam as tecnologias cujo reservatório não atende às
 *      faixas da literatura (ver MethodEngine);
 *   2. em cada um dos oito temas, a nota da tecnologia no campo é a média entre a
 *      nota de referência da tecnologia (criteriosBase) e as notas dos parâmetros
 *      avaliados no campo (Go/No-Go e Desempenho);
 *   3. a aderência final é a média dos temas ponderada pelos pesos do usuário.
 * A maturidade tecnológica (ESTMAP) aparece em cada tecnologia e pode filtrar o
 * ranking para só tecnologias comprovadas ou maduras.
 */

import { MethodEngine } from "./MethodEngine.js";

/** Os oito critérios (temas), na ordem usada pelos sliders e pelo radar. */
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

/** Classes de maturidade do ESTMAP (Van Gessel et al., 2017), da mais à menos madura. */
export const MATURITY = Object.freeze({
  madura: { label: "Madura", proven: true },
  comprovada: { label: "Comprovada", proven: true },
  piloto: { label: "Prospectiva (pilotos)", proven: false },
  pesquisa: { label: "Prospectiva (pesquisa)", proven: false },
});

/** Nota usada quando a tecnologia não tem valor para um critério. */
const MISSING_CRITERION_SCORE = 70;
/** Peso usado quando um critério não tem peso definido. */
const MISSING_WEIGHT = 50;

/**
 * @typedef {object} Technology
 * @property {string} id
 * @property {string} nome
 * @property {Record<string, number>} criteriosBase
 * @property {{ nivel?: string, descricao?: string, fonte?: string }} [maturidade]
 * @property {any[]} [regras]
 *
 * @typedef {Technology & {
 *   finalScore: number,
 *   adjustedCriteria: Record<string, number>,
 *   eliminada: boolean,
 *   avaliacoes: import("./MethodEngine.js").Evaluation[],
 *   motivosEliminacao: import("./MethodEngine.js").Evaluation[],
 * }} ScoredTechnology
 */

export class ScreeningModel {
  /**
   * @param {{
   *   technologies: Technology[], fields: any[], parameters?: any[], references?: any[],
   *   selectedField?: string, weights?: Record<string, number>, onlyProven?: boolean
   * }} options
   */
  constructor({
    technologies,
    fields,
    parameters = [],
    references = [],
    selectedField = "miranga",
    weights = DEFAULT_WEIGHTS,
    onlyProven = false,
  }) {
    this.technologies = technologies;
    this.fields = fields;
    this.selectedField = selectedField; // padrão: campo com alto potencial para CCUS
    this.weights = { ...weights };
    this.onlyProven = onlyProven;
    this.references = references;
    this.engine = new MethodEngine({ parameters, references, fields });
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

  /** @param {boolean} value Mostra só tecnologias comprovadas ou maduras. */
  setOnlyProven(value) {
    this.onlyProven = value;
  }

  /** @returns {any | undefined} Campo avaliado. */
  get field() {
    return this.fields.find((f) => f.id === this.selectedField);
  }

  /** Se a tecnologia passa no filtro de maturidade (sem classe = não filtra). */
  static isProven(tech) {
    const level = tech.maturidade?.nivel;
    return !level || MATURITY[level]?.proven !== false;
  }

  /**
   * Nota de cada tema (0–100): média entre a nota de referência da tecnologia e as
   * notas dos parâmetros do campo naquele tema.
   * @param {Technology} tech
   * @param {Record<string, number[]>} byTheme notas 0–1 dos parâmetros, por tema
   * @returns {Record<string, number>}
   */
  static themeScores(tech, byTheme = {}) {
    const scores = {};
    for (const { key } of CRITERIA) {
      const base = (tech.criteriosBase?.[key] ?? MISSING_CRITERION_SCORE) / 100;
      const values = [base, ...(byTheme[key] ?? [])];
      scores[key] = Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100);
    }
    return scores;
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
   * Avalia todas as tecnologias no campo escolhido. As viáveis vêm primeiro, da maior
   * para a menor aderência; as eliminadas pelas regras Go/No-Go vêm por último.
   * @returns {ScoredTechnology[]}
   */
  compute() {
    const field = this.field;
    const scored = this.technologies
      .filter((tech) => !this.onlyProven || ScreeningModel.isProven(tech))
      .map((tech) => {
        const { evaluations, byTheme, eliminated, reasons } = this.engine.evaluate(tech, field);
        const adjustedCriteria = ScreeningModel.themeScores(tech, byTheme);
        return {
          ...tech,
          adjustedCriteria,
          finalScore: eliminated ? 0 : ScreeningModel.weightedScore(adjustedCriteria, this.weights),
          eliminada: eliminated,
          avaliacoes: evaluations,
          motivosEliminacao: reasons,
        };
      });
    return scored.sort((a, b) => Number(a.eliminada) - Number(b.eliminada) || b.finalScore - a.finalScore);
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

  /** Rótulo da classe de maturidade (ou vazio). */
  static maturityLabel(level) {
    return MATURITY[level]?.label ?? "";
  }
}
