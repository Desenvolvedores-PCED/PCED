/**
 * Modelo probabilístico das propriedades geológicas do Recôncavo, aprendido dos intervalos
 * da planilha. É uma rede bayesiana pequena:
 *
 *   fluido ──► grau API ──► viscosidade
 *   profundidade ──► porosidade ──► permeabilidade (que também depende da profundidade)
 *   espessura do reservatório, espessura do selo: distribuições próprias (log-normais)
 *   litologias, falhas, fraturas, problema no selo: frequências observadas (suavizadas)
 *
 * Cada seta é uma regressão linear com erro normal, em escala log quando a grandeza varia
 * em ordens de magnitude (permeabilidade, viscosidade, espessuras, profundidade).
 *
 * Para completar um reservatório com dados faltando, o modelo sorteia os valores ausentes
 * na ordem das setas e dá a cada sorteio um peso igual à verossimilhança dos valores
 * conhecidos (ponderação por verossimilhança). Assim um dado conhecido "puxa" os
 * desconhecidos: uma permeabilidade baixa medida torna mais provável uma porosidade baixa.
 * Faixas ("10 a 15 %") viram sorteios uniformes dentro da faixa.
 */

import type { Interval } from "./dataset";
import {
  CATEGORICAL_KEYS,
  type CategoricalKey,
  FLUIDS,
  type GeoInputs,
  type GeoSample,
  INPUT_BY_KEY,
  isRange,
  type NumericKey,
} from "./parameters";
import {
  type CrossValidation,
  type LinearModel,
  clamp,
  fitLinear,
  leaveOneOut,
  mean,
  normal,
  normalPdf,
  predict,
  sd,
} from "./stats";

/** Variável explicativa de uma regressão, lida de um reservatório parcial. */
interface Feature {
  label: string;
  get: (s: Partial<GeoSample>) => number | undefined;
}

const log10 = (x: number | undefined) => (x !== undefined && x > 0 ? Math.log10(x) : undefined);

const FEATURES = {
  logProfundidade: { label: "log profundidade", get: (s) => log10(s.profundidadeM) },
  porosidade: { label: "porosidade", get: (s) => s.porosidadePct },
  grauApi: { label: "grau API", get: (s) => s.grauApi },
  gas: { label: "fluido gás", get: (s) => (s.fluido === undefined ? undefined : s.fluido === "gas" ? 1 : 0) },
  oleoGas: {
    label: "fluido óleo e gás",
    get: (s) => (s.fluido === undefined ? undefined : s.fluido === "oleo_gas" ? 1 : 0),
  },
} satisfies Record<string, Feature>;

/** Estrutura da rede: ordem de sorteio e variáveis explicativas de cada propriedade. */
const STRUCTURE: readonly { key: NumericKey; parents: readonly Feature[] }[] = [
  { key: "profundidadeM", parents: [] },
  { key: "porosidadePct", parents: [FEATURES.logProfundidade] },
  { key: "permeabilidadeMd", parents: [FEATURES.porosidade, FEATURES.logProfundidade] },
  { key: "espessuraReservatorioM", parents: [] },
  { key: "seloEspessuraM", parents: [] },
  { key: "grauApi", parents: [FEATURES.gas, FEATURES.oleoGas] },
  { key: "viscosidadeCp", parents: [FEATURES.grauApi, FEATURES.gas] },
];

/** Universo de categorias fixo quando a planilha prevê opções que os dados ainda não têm. */
const FIXED_UNIVERSE: Partial<Record<CategoricalKey, readonly string[]>> = {
  fluido: FLUIDS,
  informacaoCriticaSelo: ["No", "Yes"],
  falhas: ["Unfaulted", "Cap Rock faulted", "Reservoir Rock faulted"],
  fraturas: ["No fracture", "Fracture"],
};

/** Suavização de Laplace: toda categoria possível mantém alguma chance. */
const ALPHA = 1;

export interface NumericNode {
  key: NumericKey;
  parents: readonly Feature[];
  model: LinearModel;
  /** Validação deixa-um-fora (só quando há variáveis explicativas). */
  cv: CrossValidation | null;
  log: boolean;
}

export interface CategoricalNode {
  key: CategoricalKey;
  categories: string[];
  probabilities: number[];
  n: number;
}

const toModelScale = (node: { log: boolean }, v: number) => (node.log ? Math.log10(v) : v);
const fromModelScale = (node: { log: boolean }, t: number) => (node.log ? 10 ** t : t);

/** Valor pontual conhecido (faixas e ausentes ficam de fora do treino). */
const pointValue = (inputs: GeoInputs, key: NumericKey): number | undefined => {
  const v = inputs[key];
  return typeof v === "number" ? v : undefined;
};

/**
 * Distribuição da variável sem explicativas. Com menos de 3 valores, usa uma distribuição
 * larga dentro dos limites físicos (o agente admite que não sabe).
 */
function marginal(y: number[], key: NumericKey, log: boolean): LinearModel {
  if (y.length >= 3) return { coef: [mean(y)], residualSd: sd(y), n: y.length };
  const [lo, hi] = (INPUT_BY_KEY[key].bounds ?? [0, 1]).map((b) => (log ? Math.log10(b) : b)) as [
    number,
    number,
  ];
  return { coef: [(lo + hi) / 2], residualSd: (hi - lo) / 4, n: y.length };
}

/** Um reservatório sorteado e o peso dele. */
export interface WeightedSample {
  sample: GeoSample;
  logWeight: number;
}

export class ImputationModel {
  private constructor(
    readonly numeric: readonly NumericNode[],
    readonly categorical: readonly CategoricalNode[],
  ) {}

  /** Aprende a rede com os intervalos (cada relação usa os intervalos que têm os dados dela). */
  static train(intervals: readonly Interval[]): ImputationModel {
    const numeric = STRUCTURE.map(({ key, parents }) => {
      const log = INPUT_BY_KEY[key].log ?? false;
      const X: number[][] = [];
      const y: number[] = [];
      for (const { entradas } of intervals) {
        const v = pointValue(entradas, key);
        if (v === undefined || (log && v <= 0)) continue;
        const partial = entradas as Partial<GeoSample>;
        const x = parents.map((f) => f.get(partial));
        if (x.some((value) => value === undefined)) continue;
        X.push(x as number[]);
        y.push(log ? Math.log10(v) : v);
      }
      // Poucos dados para a regressão: usa só a distribuição da própria variável
      const useParents = parents.length > 0 && y.length >= parents.length + 5;
      const model = useParents ? fitLinear(X, y) : marginal(y, key, log);
      return {
        key,
        parents: useParents ? parents : [],
        model: { ...model, residualSd: Math.max(model.residualSd, 1e-3) },
        cv: useParents ? leaveOneOut(X, y) : null,
        log,
      } satisfies NumericNode;
    });

    const categorical = CATEGORICAL_KEYS.map((key) => {
      const values = intervals.map((i) => i.entradas[key]).filter((v): v is string => typeof v === "string");
      const categories = [...new Set([...(FIXED_UNIVERSE[key] ?? []), ...values])];
      const counts = categories.map((c) => values.filter((v) => v === c).length + ALPHA);
      const total = counts.reduce((s, c) => s + c, 0);
      return { key, categories, probabilities: counts.map((c) => c / total), n: values.length };
    });

    return new ImputationModel(numeric, categorical);
  }

  node(key: NumericKey): NumericNode | undefined {
    return this.numeric.find((n) => n.key === key);
  }

  /** Média e desvio da propriedade (na escala do modelo) dadas as variáveis explicativas. */
  conditional(node: NumericNode, s: Partial<GeoSample>): { mu: number; sigma: number } {
    const x = node.parents.map((f) => f.get(s) ?? 0);
    return { mu: predict(node.model, x), sigma: node.model.residualSd };
  }

  /** Sorteia um reservatório completo coerente com o que se sabe. */
  sample(inputs: GeoInputs, rng: () => number): WeightedSample {
    const s: Partial<GeoSample> = {};
    let logWeight = 0;

    for (const node of this.categorical) {
      const known = inputs[node.key];
      if (known !== undefined) {
        s[node.key] = known;
        continue;
      }
      let u = rng();
      let pick = node.categories[node.categories.length - 1]!;
      for (let i = 0; i < node.categories.length; i++) {
        u -= node.probabilities[i]!;
        if (u <= 0) {
          pick = node.categories[i]!;
          break;
        }
      }
      s[node.key] = pick;
    }

    for (const node of this.numeric) {
      const { mu, sigma } = this.conditional(node, s);
      const known = inputs[node.key];
      const [lo, hi] = INPUT_BY_KEY[node.key].bounds ?? [-Infinity, Infinity];
      if (typeof known === "number") {
        s[node.key] = known;
        if (!node.log || known > 0)
          logWeight += Math.log(normalPdf(toModelScale(node, known), mu, sigma) + 1e-300);
      } else if (isRange(known)) {
        const v = known.min + (known.max - known.min) * rng();
        s[node.key] = v;
        // Densidade na escala original (inclui a derivada do log) para a proposta uniforme
        const jacobian = node.log ? 1 / (Math.max(v, 1e-9) * Math.LN10) : 1;
        logWeight += Math.log(
          normalPdf(toModelScale(node, Math.max(v, 1e-9)), mu, sigma) * jacobian + 1e-300,
        );
      } else {
        s[node.key] = clamp(fromModelScale(node, mu + sigma * normal(rng)), lo, hi);
      }
    }

    return { sample: s as GeoSample, logWeight };
  }
}
