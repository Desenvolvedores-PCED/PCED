/**
 * Tipos das respostas da API do Agente Geológico (backend/apps/geoagent).
 *
 * O agente é uma ferramenta de machine learning em Python (numpy + scikit-learn) que roda no
 * Django: aprende a rede de propriedades da bacia, simula os cenários e aplica as regras
 * Go/No-Go da planilha. O front-end só escolhe o caso, envia os dados e desenha o resultado.
 */

import type { Interval } from "./dataset";
import type { GeoInputs, InputKey, ParameterId } from "./parameters";
import type { Score, TechnologyId } from "./technologies";

export type Source = "medido" | "faixa" | "estimado";

export interface TechnologyInfo {
  id: TechnologyId;
  sigla: string;
  nome: string;
  /** Estágio tecnológico (Van Gessel et al., 2017, Fig. 1 do artigo). */
  maturidade: string;
}

/** Tecnologia com o critério de cada parâmetro, como na planilha. */
export interface TechnologyRules extends TechnologyInfo {
  criterios: Partial<Record<ParameterId, string>>;
}

export interface AuditNote {
  tecnologia: string;
  parametro: string;
  texto: string;
}

export interface RuleResult {
  notas: Record<ParameterId, Score>;
  total: number;
  descartado: boolean;
}

export interface ParameterOutcome {
  parametro: ParameterId;
  nome: string;
  criterio: string;
  /** Probabilidades de cada nota. */
  p0: number;
  pHalf: number;
  p1: number;
  /** Nota esperada (0–1). */
  esperado: number;
  fonte: Source;
}

export interface Sensitivity {
  key: InputKey;
  label: string;
  /** Fração da incerteza explicada só por esta entrada (0–1). */
  indice: number;
}

export interface TechnologyOutcome {
  tech: TechnologyInfo;
  /** Probabilidade de não ser descartada no Go/No-Go de geologia. */
  pGo: number;
  notaEsperada: number;
  p10: number;
  p50: number;
  p90: number;
  /** Distribuição da nota em degraus de 0,5 (de 0 a 12), nos cenários aprovados e descartados. */
  histograma: { aprovado: number[]; descartado: number[] };
  parametros: ParameterOutcome[];
  /** Sensibilidade da decisão (passa ou não). */
  sensibilidadeDecisao: Sensitivity[];
  /** Sensibilidade da nota. */
  sensibilidadeNota: Sensitivity[];
  /** Resultado exato das regras, quando todas as entradas da tecnologia são conhecidas. */
  deterministico: RuleResult | null;
}

export interface InputEstimate {
  key: InputKey;
  fonte: Source | "desconhecido";
  /** Faixa P10–P90 estimada (numéricas). */
  p10?: number;
  p50?: number;
  p90?: number;
  /** Categorias mais prováveis (categóricas). */
  categorias?: { valor: string; p: number }[];
}

export interface Analog {
  interval: Interval;
  /** Distância média padronizada (0 = idêntico nas propriedades conhecidas). */
  distance: number;
  /** Peso no voto, 1 / (1 + distância). */
  similarity: number;
}

export interface AnalogVote {
  analogs: Analog[];
  /** Fração ponderada de análogos que passam em cada tecnologia (NaN sem análogos). */
  pGo: Record<TechnologyId, number>;
  /** Propriedades usadas na comparação. */
  usedKeys: string[];
}

/** Permeabilidade esperada (log10 mD, ± 1 desvio) para uma porosidade, na profundidade do caso. */
export interface CurvePoint {
  p: number;
  mu: number;
  sigma: number;
}

export interface Analysis {
  inputs: GeoInputs;
  tecnologias: TechnologyOutcome[];
  /** Mesmas tecnologias, da mais à menos indicada. */
  ranking: TechnologyOutcome[];
  estimativas: InputEstimate[];
  analogos: AnalogVote;
  /** Tamanho efetivo da amostra (quantos cenários de fato pesam). */
  ess: number;
  cenarios: number;
  semente: number;
  conhecidos: number;
  curvaPermeabilidade: CurvePoint[];
  leitura: string[];
}

export type Algorithm = "bayes" | "gp" | "marginal";

/** Uma propriedade numérica da rede aprendida e a qualidade da previsão dela. */
export interface ModelNode {
  key: InputKey;
  label: string;
  unit: string;
  /** Variáveis explicativas (vazio = distribuição da bacia). */
  explicadaPor: string[];
  algoritmo: Algorithm;
  algoritmoNome: string;
  /** Intervalos usados no treino. */
  n: number;
  log: boolean;
  /** Erro típico fora da amostra, na escala do modelo (log10 quando `log`). */
  erroTipico: number;
  /** Q² fora da amostra do algoritmo escolhido. */
  q2: number | null;
  /** Q² de cada candidato testado. */
  candidatos: Partial<Record<Algorithm, number>>;
}

export interface ModelSummary {
  intervalosTreino: number;
  intervalosReferencia: number;
  semente: number;
  cenarios: number;
  numericas: ModelNode[];
  categoricas: { key: InputKey; label: string; n: number; categorias: { valor: string; p: number }[] }[];
}

/** GET /api/geoagent/: o que o painel precisa para montar a tela. */
export interface GeoAgentMeta {
  fonte: string;
  intervalos: Interval[];
  tecnologias: TechnologyRules[];
  notasAuditoria: AuditNote[];
  modelo: ModelSummary;
  cenariosValidacao: { id: string; label: string }[];
}

export interface ValidationRow {
  tech: TechnologyInfo;
  /** Erro quadrático médio da probabilidade (0 = perfeito). */
  brier: number;
  /** Brier de quem chuta sempre a taxa de aprovação da base. */
  brierBase: number;
  /** Ganho sobre o chute: 1 − brier/brierBase (positivo = o agente ajuda). */
  skill: number | null;
  /** Acerto ao classificar (probabilidade ≥ 50% = passa). */
  acuracia: number;
  /** Quantos dos intervalos passam de fato. */
  aprovados: number;
}

export interface ValidationReport {
  cenario: string;
  label: string;
  linhas: ValidationRow[];
}
