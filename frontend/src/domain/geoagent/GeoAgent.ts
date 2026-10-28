/**
 * Agente Geológico de screening (fase 1 do método de Câmara & Gálvez-Martos, 2022, tema
 * Geologia).
 *
 * O que ele faz com um reservatório, com dados completos ou não:
 *   1. completa os dados que faltam com o modelo aprendido da bacia (ImputationModel),
 *      sorteando milhares de cenários coerentes com o que se sabe;
 *   2. passa cada cenário pelas regras Go/No-Go da planilha (technologies.ts), sem mudar
 *      nada nas regras;
 *   3. resume: probabilidade de cada tecnologia passar, faixa da nota de geologia (P10, P50,
 *      P90), chance de cada parâmetro reprovar, e qual dado desconhecido mais pesa na decisão
 *      (índice de sensibilidade de primeira ordem);
 *   4. compara com os intervalos reais mais parecidos (AnalogFinder) e escreve a leitura.
 *
 * Com os 13 dados conhecidos o resultado é exatamente o da planilha (probabilidade 0 ou 1).
 * Tudo é determinístico para a mesma semente.
 */

import { AnalogFinder, type AnalogVote } from "./AnalogFinder";
import { COMPLETE_INTERVALS, INTERVALS, type Interval, ruleInputs } from "./dataset";
import { ImputationModel } from "./ImputationModel";
import {
  CATEGORICAL_KEYS,
  type CategoricalKey,
  type GeoInputs,
  INPUT_BY_KEY,
  type InputKey,
  INPUTS,
  isRange,
  NUMERIC_KEYS,
  type NumericKey,
  PARAMETER_LABELS,
  type ParameterId,
} from "./parameters";
import { createRng, weightedQuantile } from "./stats";
import {
  applyRules,
  type GeoTechnology,
  MAX_SCORE,
  type RuleResult,
  TECHNOLOGIES,
  type TechnologyId,
} from "./technologies";

export type Source = "medido" | "faixa" | "estimado";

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
  tech: GeoTechnology;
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
  conhecidos: number;
  leitura: string[];
}

export interface AnalyzeOptions {
  samples?: number;
  seed?: number;
  /** Ao analisar um intervalo da própria base, tira ele dos análogos. */
  excludeId?: string;
}

/** Semente padrão: data de publicação do artigo (15/07/2022). */
export const DEFAULT_SEED = 20220715;
export const DEFAULT_SAMPLES = 3000;
const SENSITIVITY_BINS = 10;
/** Abaixo disso o índice é ruído da amostragem (a entrada não muda o resultado). */
const SENSITIVITY_FLOOR = 0.02;
const pct = (p: number) => `${Math.round(p * 100)}%`;
const fmt = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });

/** De onde vem o valor de uma entrada no caso analisado. */
export function sourceOf(inputs: GeoInputs, key: InputKey): Source | "desconhecido" {
  const v = inputs[key];
  if (v === undefined) return "desconhecido";
  return isRange(v) ? "faixa" : "medido";
}

/**
 * Índice de sensibilidade de primeira ordem: quanto da variância de y some quando se conhece
 * a entrada x (variância das médias de y por faixa de x, dividida pela variância total).
 */
function firstOrderIndex(
  x: readonly (number | string)[],
  y: readonly number[],
  w: readonly number[],
): number {
  const total = w.reduce((s, v) => s + v, 0);
  const my = y.reduce((s, v, i) => s + v * w[i]!, 0) / total;
  const vy = y.reduce((s, v, i) => s + w[i]! * (v - my) ** 2, 0) / total;
  if (vy < 1e-9) return 0;

  let bins: number[];
  if (typeof x[0] === "number") {
    const nums = x as number[];
    const edges = Array.from({ length: SENSITIVITY_BINS - 1 }, (_, i) =>
      weightedQuantile(nums, w, (i + 1) / SENSITIVITY_BINS),
    );
    bins = nums.map((v) => edges.filter((e) => v > e).length);
  } else {
    const cats = [...new Set(x as string[])];
    bins = (x as string[]).map((v) => cats.indexOf(v));
  }
  const sums = new Map<number, { w: number; wy: number }>();
  bins.forEach((b, i) => {
    const acc = sums.get(b) ?? { w: 0, wy: 0 };
    acc.w += w[i]!;
    acc.wy += w[i]! * y[i]!;
    sums.set(b, acc);
  });
  let between = 0;
  for (const { w: bw, wy } of sums.values()) between += bw * (wy / bw - my) ** 2;
  return Math.min(1, between / total / vy);
}

export class GeoAgent {
  readonly model: ImputationModel;
  readonly analogFinder: AnalogFinder;

  constructor(
    readonly trainingIntervals: readonly Interval[] = INTERVALS,
    referenceIntervals: readonly Interval[] = COMPLETE_INTERVALS,
  ) {
    this.model = ImputationModel.train(trainingIntervals);
    this.analogFinder = new AnalogFinder(referenceIntervals);
  }

  analyze(rawInputs: GeoInputs, options: AnalyzeOptions = {}): Analysis {
    const inputs = ruleInputs(rawInputs);
    const n = options.samples ?? DEFAULT_SAMPLES;
    const rng = createRng(options.seed ?? DEFAULT_SEED);

    const draws = Array.from({ length: n }, () => this.model.sample(inputs, rng));
    const maxLog = Math.max(...draws.map((d) => d.logWeight));
    const weights = draws.map((d) => Math.exp(d.logWeight - maxLog));
    const totalW = weights.reduce((s, v) => s + v, 0);
    const ess = totalW ** 2 / weights.reduce((s, v) => s + v * v, 0);
    const samples = draws.map((d) => d.sample);
    const avg = (values: readonly number[]) => values.reduce((s, v, i) => s + v * weights[i]!, 0) / totalW;

    const tecnologias = TECHNOLOGIES.map((tech) => {
      const results = samples.map((s) => applyRules(tech, s));
      const go = results.map((r) => (r.descartado ? 0 : 1));
      const totals = results.map((r) => r.total);

      const bins = () => Array.from({ length: MAX_SCORE * 2 + 1 }, () => 0);
      const histograma = { aprovado: bins(), descartado: bins() };
      totals.forEach((t, i) => {
        const target = go[i] ? histograma.aprovado : histograma.descartado;
        target[Math.round(t * 2)]! += weights[i]! / totalW;
      });

      const parametros = tech.regras.map((rule) => {
        const notas = results.map((r) => r.notas[rule.parametro]);
        const sources = rule.entradas.map((k) => sourceOf(inputs, k));
        const fonte: Source = sources.includes("desconhecido")
          ? "estimado"
          : sources.includes("faixa")
            ? "faixa"
            : "medido";
        return {
          parametro: rule.parametro,
          nome: PARAMETER_LABELS[rule.parametro],
          criterio: rule.criterio,
          p0: avg(notas.map((v) => (v === 0 ? 1 : 0))),
          pHalf: avg(notas.map((v) => (v === 0.5 ? 1 : 0))),
          p1: avg(notas.map((v) => (v === 1 ? 1 : 0))),
          esperado: avg(notas),
          fonte,
        };
      });

      // Sensibilidade: só entradas incertas que as regras desta tecnologia leem
      const uncertain = [...new Set(tech.regras.flatMap((r) => r.entradas))].filter(
        (k) => sourceOf(inputs, k) !== "medido",
      );
      const sensitivity = (y: number[]) =>
        uncertain
          .map((key) => ({
            key,
            label: INPUT_BY_KEY[key].label,
            indice: firstOrderIndex(
              samples.map((s) => s[key]),
              y,
              weights,
            ),
          }))
          .filter((s) => s.indice >= SENSITIVITY_FLOOR)
          .sort((a, b) => b.indice - a.indice);

      const needed = [...new Set(tech.regras.flatMap((r) => r.entradas))];
      const allKnown = needed.every((k) => sourceOf(inputs, k) === "medido");

      return {
        tech,
        pGo: avg(go),
        notaEsperada: avg(totals),
        p10: weightedQuantile(totals, weights, 0.1),
        p50: weightedQuantile(totals, weights, 0.5),
        p90: weightedQuantile(totals, weights, 0.9),
        histograma,
        parametros,
        sensibilidadeDecisao: sensitivity(go),
        sensibilidadeNota: sensitivity(totals),
        deterministico: allKnown ? applyRules(tech, samples[0]!) : null,
      } satisfies TechnologyOutcome;
    });

    const ranking = [...tecnologias].sort((a, b) => b.pGo - a.pGo || b.notaEsperada - a.notaEsperada);

    const estimativas: InputEstimate[] = INPUTS.map(({ key }) => {
      const fonte = sourceOf(inputs, key);
      if ((NUMERIC_KEYS as readonly string[]).includes(key)) {
        const values = samples.map((s) => s[key as NumericKey]);
        return {
          key,
          fonte: fonte === "desconhecido" ? "estimado" : fonte,
          p10: weightedQuantile(values, weights, 0.1),
          p50: weightedQuantile(values, weights, 0.5),
          p90: weightedQuantile(values, weights, 0.9),
        };
      }
      const values = samples.map((s) => s[key as CategoricalKey]);
      const cats = [...new Set(values)]
        .map((valor) => ({ valor, p: avg(values.map((v) => (v === valor ? 1 : 0))) }))
        .sort((a, b) => b.p - a.p);
      return { key, fonte: fonte === "desconhecido" ? "estimado" : fonte, categorias: cats };
    });

    const analogos = this.analogFinder.find(inputs, 5, options.excludeId);
    const conhecidos = Object.keys(inputs).length;

    const analysis: Analysis = {
      inputs,
      tecnologias,
      ranking,
      estimativas,
      analogos,
      ess,
      cenarios: n,
      conhecidos,
      leitura: [],
    };
    analysis.leitura = narrate(analysis, this.trainingIntervals.length);
    return analysis;
  }
}

/** A leitura do agente em frases curtas (o que um geólogo diria olhando o painel). */
export function narrate(a: Analysis, trainingSize: number): string[] {
  const total = NUMERIC_KEYS.length + CATEGORICAL_KEYS.length;
  const lines: string[] = [];
  const missing = total - a.conhecidos;

  lines.push(
    missing === 0
      ? `O caso tem os ${total} dados geológicos. O resultado é o mesmo da planilha, sem incerteza.`
      : `O caso tem ${a.conhecidos} de ${total} dados geológicos. ${missing === 1 ? "O dado restante foi estimado" : `Os ${missing} restantes foram estimados`} ` +
          `em ${a.cenarios.toLocaleString("pt-BR")} cenários, com o modelo aprendido de ${trainingSize} intervalos do Recôncavo.`,
  );

  const best = a.ranking[0];
  if (best && best.pGo >= 0.01) {
    lines.push(
      `A tecnologia mais indicada é ${best.tech.sigla}. Ela passa no Go/No-Go de geologia em ${pct(best.pGo)} ` +
        `dos cenários, com nota mediana de ${fmt(best.p50)} em ${MAX_SCORE}.`,
    );
  } else {
    lines.push("Nenhuma tecnologia passa no Go/No-Go de geologia em pelo menos 1% dos cenários.");
  }

  const certainOut = a.tecnologias.filter((t) => t.pGo < 0.01);
  if (certainOut.length) {
    const causes = certainOut.map((t) => {
      const cause = t.parametros
        .filter((p) => p.p0 > 0.99)
        .map((p) => p.nome.toLowerCase())
        .slice(0, 2);
      return cause.length ? `${t.tech.sigla} (${cause.join(" e ")})` : t.tech.sigla;
    });
    lines.push(`Descartadas em praticamente todos os cenários: ${causes.join("; ")}.`);
  }

  const open = a.ranking.filter((t) => t.pGo >= 0.1 && t.pGo <= 0.9);
  const decisive = open.find((t) => t.sensibilidadeDecisao.length);
  if (decisive) {
    const top = decisive.sensibilidadeDecisao[0]!;
    lines.push(
      `Para ${decisive.tech.sigla}, o dado que mais decide é ${top.label.toLowerCase()}: ` +
        `sozinho, ele explica ${pct(top.indice)} da incerteza sobre passar ou não. É o primeiro dado a medir.`,
    );
  }

  const { analogos } = a;
  if (best && analogos.analogs.length) {
    const vote = analogos.pGo[best.tech.id];
    const names = [...new Set(analogos.analogs.map((x) => x.interval.campo))].slice(0, 3).join(", ");
    const agree = Math.abs(vote - best.pGo) <= 0.25;
    lines.push(
      `Entre os intervalos reais mais parecidos (${names}), ${pct(vote)} passam em ${best.tech.sigla}. ` +
        (agree
          ? "Os análogos confirmam a estimativa."
          : "Os análogos divergem: vale olhar os dados com cuidado."),
    );
  }

  if (missing > 0 && a.ess < a.cenarios * 0.05) {
    lines.push(
      "Os dados conhecidos fogem do padrão da bacia, então poucos cenários ficam coerentes com eles. " +
        "Trate as probabilidades como indicativas.",
    );
  }

  const unknownStructure = (["falhas", "fraturas"] as const).filter((k) => a.inputs[k] === undefined);
  if (unknownStructure.length) {
    lines.push(
      `Sem informação de ${unknownStructure.join(" e ")}, ` +
        "o agente usa a frequência da bacia, onde quase todos os intervalos estudados são intactos.",
    );
  }

  return lines;
}

/** Cenários de validação: quais dados esconder de cada intervalo completo. */
export const VALIDATION_SCENARIOS: readonly { id: string; label: string; hide: readonly InputKey[] }[] = [
  { id: "perm", label: "Sem permeabilidade", hide: ["permeabilidadeMd"] },
  {
    id: "selo",
    label: "Sem dados do selo",
    hide: ["seloLitologia", "seloEspessuraM", "informacaoCriticaSelo"],
  },
  {
    id: "estrutura",
    label: "Sem litologias, falhas e fraturas",
    hide: ["seloLitologia", "reservatorioLitologia", "falhas", "fraturas", "informacaoCriticaSelo"],
  },
  {
    id: "minimo",
    label: "Só profundidade, porosidade e fluido",
    hide: INPUTS.map((d) => d.key).filter((k) => !["profundidadeM", "porosidadePct", "fluido"].includes(k)),
  },
];

export interface ValidationRow {
  tech: GeoTechnology;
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

/**
 * Validação deixa-um-fora: para cada intervalo completo, treina o agente sem ele, esconde
 * os dados do cenário e compara a probabilidade prevista com o resultado real da planilha.
 */
export function crossValidate(
  hide: readonly InputKey[],
  { samples = 600, intervals = INTERVALS }: { samples?: number; intervals?: readonly Interval[] } = {},
): ValidationRow[] {
  const complete = intervals.filter((i) => i.planilha);
  const predictions = complete.map((target) => {
    const training = intervals.filter((i) => i.id !== target.id);
    const agent = new GeoAgent(
      training,
      complete.filter((i) => i.id !== target.id),
    );
    const inputs = ruleInputs(target.entradas);
    hide.forEach((k) => delete inputs[k]);
    const analysis = agent.analyze(inputs, { samples });
    return { target, analysis, baseRates: training.filter((i) => i.planilha) };
  });

  return TECHNOLOGIES.map((tech) => {
    let brier = 0;
    let brierBase = 0;
    let hits = 0;
    let aprovados = 0;
    for (const { target, analysis, baseRates } of predictions) {
      const truth = target.planilha![tech.id as TechnologyId].descartado ? 0 : 1;
      const p = analysis.tecnologias.find((t) => t.tech.id === tech.id)!.pGo;
      const base = baseRates.filter((i) => !i.planilha![tech.id].descartado).length / baseRates.length;
      brier += (p - truth) ** 2;
      brierBase += (base - truth) ** 2;
      hits += (p >= 0.5 ? 1 : 0) === truth ? 1 : 0;
      aprovados += truth;
    }
    const n = predictions.length;
    return {
      tech,
      brier: brier / n,
      brierBase: brierBase / n,
      skill: brierBase > 1e-9 ? 1 - brier / brierBase : null,
      acuracia: hits / n,
      aprovados,
    };
  });
}

export type { TechnologyId };
