/**
 * Cálculos do histórico de produção mostrado na janela de detalhes do mapa (lógica pura, sem DOM).
 */

/** Variação abaixo da qual a produção é considerada estável (em %). */
const STABLE_THRESHOLD_PCT = 2;
/** Altura mínima de uma barra (em %), para meses fracos continuarem visíveis. */
const MIN_BAR_PCT = 15;

/** Altura de cada barra: proporcional ao maior mês, com um mínimo de 15%. */
export function barHeights(history: readonly number[]): number[] {
  const max = Math.max(...history, 1);
  return history.map((value) => Math.max((value / max) * 100, MIN_BAR_PCT));
}

export interface ProductionTrend {
  label: "Estável" | "Alta" | "Queda";
  /** Variação do primeiro para o último mês, em %. */
  changePct: number;
}

/**
 * Tendência do período: compara o último mês com o primeiro.
 * Devolve null quando não há dados suficientes (menos de 2 meses ou primeiro mês zerado).
 */
export function productionTrend(history: readonly number[]): ProductionTrend | null {
  const first = history[0];
  const last = history.at(-1);
  if (history.length < 2 || first === undefined || last === undefined || first <= 0) return null;
  const changePct = ((last - first) / first) * 100;
  const label = Math.abs(changePct) < STABLE_THRESHOLD_PCT ? "Estável" : changePct > 0 ? "Alta" : "Queda";
  return { label, changePct };
}

/** Texto da tendência, ex.: "Estável (+1,8%)". */
export function formatTrend({ label, changePct }: ProductionTrend): string {
  const sign = changePct > 0 ? "+" : "";
  return `${label} (${sign}${changePct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%)`;
}
