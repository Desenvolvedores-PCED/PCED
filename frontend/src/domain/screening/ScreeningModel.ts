/**
 * Modelo do Simulador de Screening Multicritério (cálculo puro, sem DOM nem React).
 *
 * Segue a fase 1 (Screening) do método de Câmara & Gálvez-Martos (2022):
 *   1. regras Go/No-Go eliminam as tecnologias cujo reservatório não atende às faixas da
 *      literatura (ver MethodEngine);
 *   2. em cada um dos oito temas, a nota da tecnologia no campo é a média entre a nota de
 *      referência da tecnologia (criteriosBase) e as notas dos parâmetros avaliados no
 *      campo (Go/No-Go e Desempenho);
 *   3. a aderência final é a média dos temas ponderada pelos pesos do usuário.
 * A maturidade tecnológica (ESTMAP) aparece em cada tecnologia e pode filtrar o ranking para
 * só tecnologias comprovadas ou maduras.
 *
 * O modelo é imutável do ponto de vista da interface: cada mudança (peso, campo, filtro)
 * gera um novo estado, o que combina com o React (useMemo recalcula quando algo muda).
 */

import type {
  CriterionKey,
  Field,
  MaturityLevel,
  ScreeningParameter,
  ScreeningReference,
  ScreeningTechnology,
} from "@/types/api";

import { type Evaluation, MethodEngine } from "./MethodEngine";

/** Os oito critérios (temas), na ordem usada pelos sliders e pelo radar. */
export const CRITERIA: readonly { key: CriterionKey; label: string; sliderLabel: string }[] = [
  { key: "geologiaSelo", label: "Geologia/Selo", sliderLabel: "Geologia & Selo" },
  { key: "viabilidadeTecnica", label: "Engenharia", sliderLabel: "Engenharia / Viabilidade" },
  { key: "superficieDutos", label: "Superfície", sliderLabel: "Infraestrutura & Dutos" },
  { key: "meioAmbiente", label: "Meio Ambiente", sliderLabel: "Meio Ambiente & Ciclo" },
  { key: "segurancaRiscos", label: "Segurança", sliderLabel: "Segurança Operacional" },
  { key: "aspectosSociais", label: "Social", sliderLabel: "Aspectos Sociais" },
  { key: "economiaCapex", label: "Economia", sliderLabel: "Economia & CAPEX" },
  { key: "regulacaoMarco", label: "Regulação", sliderLabel: "Regulação & Licenciamento" },
];

export type Weights = Record<CriterionKey, number>;

/** Pesos iniciais dos sliders. */
export const DEFAULT_WEIGHTS: Readonly<Weights> = Object.freeze({
  geologiaSelo: 90,
  viabilidadeTecnica: 85,
  superficieDutos: 80,
  meioAmbiente: 90,
  segurancaRiscos: 85,
  aspectosSociais: 75,
  economiaCapex: 70,
  regulacaoMarco: 80,
});

/** Limites dos sliders de peso. */
export const WEIGHT_RANGE = { min: 10, max: 100, step: 5 } as const;

/** Classes de maturidade do ESTMAP (Van Gessel et al., 2017), da mais à menos madura. */
export const MATURITY: Readonly<Record<MaturityLevel, { label: string; proven: boolean }>> = Object.freeze({
  madura: { label: "Madura", proven: true },
  comprovada: { label: "Comprovada", proven: true },
  piloto: { label: "Prospectiva (pilotos)", proven: false },
  pesquisa: { label: "Prospectiva (pesquisa)", proven: false },
});

/** Nota usada quando a tecnologia não tem valor para um critério. */
const MISSING_CRITERION_SCORE = 70;
/** Peso usado quando um critério não tem peso definido. */
const MISSING_WEIGHT = 50;

/** Tecnologia avaliada num campo. */
export interface ScoredTechnology extends ScreeningTechnology {
  finalScore: number;
  /** Nota 0–100 de cada tema. */
  adjustedCriteria: Record<CriterionKey, number>;
  eliminada: boolean;
  avaliacoes: Evaluation[];
  motivosEliminacao: Evaluation[];
}

export interface ScreeningOptions {
  technologies: ScreeningTechnology[];
  fields: Field[];
  parameters?: ScreeningParameter[];
  references?: ScreeningReference[];
}

export class ScreeningModel {
  readonly technologies: ScreeningTechnology[];
  readonly fields: Field[];
  readonly references: ScreeningReference[];
  private readonly engine: MethodEngine;

  constructor({ technologies, fields, parameters = [], references = [] }: ScreeningOptions) {
    this.technologies = technologies;
    this.fields = fields;
    this.references = references;
    this.engine = new MethodEngine({ parameters, references, fields });
  }

  /** Campo pelo id (ou undefined). */
  field(fieldId: string): Field | undefined {
    return this.fields.find((f) => f.id === fieldId);
  }

  /** Campo inicial: Miranga (alto potencial para CCUS), ou o primeiro da lista. */
  defaultFieldId(): string {
    return this.field("miranga")?.id ?? this.fields[0]?.id ?? "";
  }

  /** Se a tecnologia passa no filtro de maturidade (sem classe = não filtra). */
  static isProven(tech: Pick<ScreeningTechnology, "maturidade">): boolean {
    const level = tech.maturidade?.nivel;
    return !level || MATURITY[level]?.proven !== false;
  }

  /** Nota de cada tema (0–100): média entre a nota de referência e os parâmetros do campo. */
  static themeScores(
    tech: Pick<ScreeningTechnology, "criteriosBase">,
    byTheme: Partial<Record<CriterionKey, number[]>> = {},
  ): Record<CriterionKey, number> {
    const scores = {} as Record<CriterionKey, number>;
    for (const { key } of CRITERIA) {
      const base = (tech.criteriosBase?.[key] ?? MISSING_CRITERION_SCORE) / 100;
      const values = [base, ...(byTheme[key] ?? [])];
      scores[key] = Math.round((values.reduce((sum, v) => sum + v, 0) / values.length) * 100);
    }
    return scores;
  }

  /**
   * Média ponderada das notas, arredondada (sempre entre 0 e 100).
   * Só valores ausentes recebem o padrão: peso 0 tira o critério da conta e nota 0
   * continua 0. O mesmo peso entra no numerador e no total, senão passaria de 100%.
   */
  static weightedScore(
    criteria: Partial<Record<string, number>>,
    weights: Partial<Record<string, number>>,
  ): number {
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
   * Avalia todas as tecnologias num campo. As viáveis vêm primeiro, da maior para a menor
   * aderência; as eliminadas pelas regras Go/No-Go vêm por último.
   */
  compute(fieldId: string, weights: Weights = DEFAULT_WEIGHTS, onlyProven = false): ScoredTechnology[] {
    const field = this.field(fieldId);
    return this.technologies
      .filter((tech) => !onlyProven || ScreeningModel.isProven(tech))
      .map((tech) => {
        const { evaluations, byTheme, eliminated, reasons } = this.engine.evaluate(tech, field);
        const adjustedCriteria = ScreeningModel.themeScores(tech, byTheme);
        return {
          ...tech,
          adjustedCriteria,
          finalScore: eliminated ? 0 : ScreeningModel.weightedScore(adjustedCriteria, weights),
          eliminada: eliminated,
          avaliacoes: evaluations,
          motivosEliminacao: reasons,
        };
      })
      .sort((a, b) => Number(a.eliminada) - Number(b.eliminada) || b.finalScore - a.finalScore);
  }

  /** Faixa de cor da nota (usada no ranking). */
  static scoreBand(score: number): "high" | "mid" | "low" {
    if (score >= 80) return "high";
    if (score >= 70) return "mid";
    return "low";
  }

  /** Rótulo da posição no ranking (a partir de 0). */
  static rankLabel(rank: number): string {
    if (rank === 0) return "1º · Recomendação Principal";
    if (rank === 1) return "2º · Alternativa";
    if (rank === 2) return "3º · Alternativa";
    return `${rank + 1}ª Posição`;
  }

  /** Rótulo da classe de maturidade (ou vazio). */
  static maturityLabel(level: MaturityLevel | undefined): string {
    return level ? (MATURITY[level]?.label ?? "") : "";
  }
}
