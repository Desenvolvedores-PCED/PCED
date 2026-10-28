/**
 * Reservatórios análogos (k vizinhos mais próximos): entre os intervalos com dados completos
 * da planilha, os mais parecidos com o caso analisado. Serve de segunda opinião, baseada só
 * em exemplos reais: "intervalos parecidos com este passaram ou não?".
 *
 * A distância usa só as propriedades conhecidas do caso, cada uma padronizada pela variação
 * dos intervalos de referência (escala log para permeabilidade, viscosidade e espessuras).
 */

import { COMPLETE_INTERVALS, type Interval } from "./dataset";
import { type GeoInputs, INPUT_BY_KEY, isRange, type NumericKey } from "./parameters";
import { mean, sd } from "./stats";
import { TECHNOLOGIES, type TechnologyId } from "./technologies";

const DISTANCE_KEYS: readonly NumericKey[] = [
  "profundidadeM",
  "porosidadePct",
  "permeabilidadeMd",
  "espessuraReservatorioM",
  "seloEspessuraM",
  "grauApi",
];

/** Diferença de fluido conta como uma unidade padronizada. */
const FLUID_MISMATCH = 1;

export interface Analog {
  interval: Interval;
  /** Distância média padronizada (0 = idêntico nas propriedades conhecidas). */
  distance: number;
  /** Peso no voto, 1 / (1 + distância). */
  similarity: number;
}

export interface AnalogVote {
  analogs: Analog[];
  /** Fração ponderada de análogos que passam em cada tecnologia. */
  pGo: Record<TechnologyId, number>;
  /** Propriedades usadas na comparação. */
  usedKeys: string[];
}

const scaled = (key: NumericKey, v: number) => (INPUT_BY_KEY[key].log ? Math.log10(Math.max(v, 1e-9)) : v);

const pointOf = (v: GeoInputs[NumericKey]): number | undefined =>
  v === undefined ? undefined : isRange(v) ? (v.min + v.max) / 2 : v;

export class AnalogFinder {
  private readonly stats: Map<NumericKey, { m: number; s: number }>;

  constructor(private readonly reference: readonly Interval[] = COMPLETE_INTERVALS) {
    this.stats = new Map(
      DISTANCE_KEYS.map((key) => {
        const values = reference
          .map((i) => pointOf(i.entradas[key]))
          .filter((v): v is number => v !== undefined)
          .map((v) => scaled(key, v));
        return [key, { m: mean(values), s: sd(values) || 1 }];
      }),
    );
  }

  /** Os k análogos mais próximos e o voto deles (excluindo o próprio intervalo, se for um). */
  find(inputs: GeoInputs, k = 5, excludeId?: string): AnalogVote {
    const usedKeys: string[] = DISTANCE_KEYS.filter((key) => inputs[key] !== undefined);
    if (inputs.fluido) usedKeys.push("fluido");

    const empty = Object.fromEntries(TECHNOLOGIES.map((t) => [t.id, Number.NaN])) as Record<
      TechnologyId,
      number
    >;
    if (!usedKeys.length) return { analogs: [], pGo: empty, usedKeys };

    const analogs = this.reference
      .filter((i) => i.id !== excludeId)
      .map((interval) => {
        let sum = 0;
        let count = 0;
        for (const key of DISTANCE_KEYS) {
          const q = pointOf(inputs[key]);
          const r = pointOf(interval.entradas[key]);
          if (q === undefined || r === undefined) continue;
          const { s } = this.stats.get(key)!;
          sum += ((scaled(key, q) - scaled(key, r)) / s) ** 2;
          count++;
        }
        if (inputs.fluido && interval.entradas.fluido) {
          sum += inputs.fluido === interval.entradas.fluido ? 0 : FLUID_MISMATCH;
          count++;
        }
        const distance = count ? Math.sqrt(sum / count) : Infinity;
        return { interval, distance, similarity: 1 / (1 + distance) };
      })
      .sort((a, b) => a.distance - b.distance)
      .slice(0, k);

    const totalWeight = analogs.reduce((s, a) => s + a.similarity, 0);
    const pGo = Object.fromEntries(
      TECHNOLOGIES.map((t) => [
        t.id,
        analogs.reduce((s, a) => s + (a.interval.planilha?.[t.id].descartado ? 0 : a.similarity), 0) /
          totalWeight,
      ]),
    ) as Record<TechnologyId, number>;

    return { analogs, pGo, usedKeys };
  }
}
