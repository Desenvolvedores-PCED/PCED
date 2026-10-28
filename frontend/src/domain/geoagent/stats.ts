/**
 * Estatística básica do agente, sem dependências: gerador aleatório com semente (resultados
 * reproduzíveis), normal, regressão linear (mínimos quadrados com validação deixa-um-fora)
 * e quantis ponderados.
 */

/** Gerador pseudoaleatório mulberry32: mesma semente, mesma sequência. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normal padrão por Box-Muller. */
export function normal(rng: () => number): number {
  const u = Math.max(rng(), Number.EPSILON);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

export function normalPdf(x: number, mean: number, sd: number): number {
  const z = (x - mean) / sd;
  return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
}

export const mean = (xs: readonly number[]): number => xs.reduce((s, x) => s + x, 0) / xs.length;

export function sd(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** Resolve A·x = b por eliminação de Gauss com pivotamento parcial. */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i] as number]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r]![col]!) > Math.abs(M[pivot]![col]!)) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot]!, M[col]!];
    const p = M[col]![col]!;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]! / p;
      for (let c = col; c <= n; c++) M[r]![c]! -= f * M[col]![c]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

export interface LinearModel {
  /** Intercepto seguido dos coeficientes, na ordem das variáveis. */
  coef: number[];
  /** Desvio-padrão dos resíduos (o erro típico de uma estimativa). */
  residualSd: number;
  n: number;
}

/**
 * Mínimos quadrados com uma penalidade ridge pequena (estabiliza com poucos dados).
 * O intercepto não é penalizado.
 */
export function fitLinear(X: readonly number[][], y: readonly number[], ridge = 1e-3): LinearModel {
  const n = y.length;
  const p = (X[0]?.length ?? 0) + 1;
  const rows = X.map((x) => [1, ...x]);
  const XtX = Array.from({ length: p }, (_, i) =>
    Array.from(
      { length: p },
      (_, j) => rows.reduce((s, r) => s + r[i]! * r[j]!, 0) + (i === j && i > 0 ? ridge : 0),
    ),
  );
  const Xty = Array.from({ length: p }, (_, i) => rows.reduce((s, r, k) => s + r[i]! * y[k]!, 0));
  const coef = solve(XtX, Xty);
  const sse = rows.reduce((s, r, k) => s + (y[k]! - predict({ coef, residualSd: 0, n }, r.slice(1))) ** 2, 0);
  const dof = Math.max(1, n - p);
  return { coef, residualSd: Math.sqrt(sse / dof), n };
}

export const predict = (model: LinearModel, x: readonly number[]): number =>
  model.coef.reduce((s, c, i) => s + c * (i === 0 ? 1 : x[i - 1]!), 0);

export interface CrossValidation {
  /** Erro quadrático médio (raiz) das previsões deixa-um-fora. */
  rmse: number;
  /** Q²: fração da variância explicada fora da amostra (1 = perfeito; ≤ 0 = não ajuda). */
  q2: number;
}

/** Validação deixa-um-fora: cada ponto é previsto por um modelo treinado sem ele. */
export function leaveOneOut(X: readonly number[][], y: readonly number[]): CrossValidation {
  const n = y.length;
  let press = 0;
  for (let i = 0; i < n; i++) {
    const model = fitLinear(
      X.filter((_, k) => k !== i),
      y.filter((_, k) => k !== i),
    );
    press += (y[i]! - predict(model, X[i]!)) ** 2;
  }
  const m = mean(y);
  const sst = y.reduce((s, v) => s + (v - m) ** 2, 0);
  return { rmse: Math.sqrt(press / n), q2: sst > 0 ? 1 - press / sst : 0 };
}

/** Quantil q (0–1) de valores com pesos. */
export function weightedQuantile(values: readonly number[], weights: readonly number[], q: number): number {
  const order = values.map((v, i) => [v, weights[i]!] as const).sort((a, b) => a[0] - b[0]);
  const total = order.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [v, w] of order) {
    acc += w;
    if (acc >= q * total) return v;
  }
  return order[order.length - 1]?.[0] ?? Number.NaN;
}
