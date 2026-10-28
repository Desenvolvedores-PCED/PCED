/**
 * Dados de treino do agente: intervalos de reservatório da Bacia do Recôncavo extraídos da
 * planilha aplicacao_ut.xlsx (scripts/extrair_geologia_planilha.py), e a conversão dos campos
 * da plataforma para o mesmo formato.
 */

import type { Field } from "@/types/api";

import raw from "./data/intervalos-reconcavo.json";
import { CATEGORICAL_KEYS, type GeoInputs, NUMERIC_KEYS, type ParameterId } from "./parameters";
import type { TechnologyId } from "./technologies";

/** Resultado que a própria planilha calculou (só nos intervalos com dados completos). */
export interface SpreadsheetResult {
  notas: Record<ParameterId, number>;
  descartado: boolean;
  total: number;
}

export interface Interval {
  id: string;
  /** Linha da aba Register. */
  linha: number;
  campo: string;
  poco: string | null;
  /** Topo e base do intervalo, como escrito na planilha. */
  intervalo: string | null;
  entradas: GeoInputs & { formacao?: string };
  planilha?: Record<TechnologyId, SpreadsheetResult>;
}

interface Dataset {
  fonte: string;
  intervalos: Interval[];
}

export const DATASET = raw as unknown as Dataset;

export const INTERVALS: readonly Interval[] = DATASET.intervalos;

/** Intervalos com os 13 dados (o gabarito da planilha existe para eles). */
export const COMPLETE_INTERVALS: readonly Interval[] = INTERVALS.filter((i) => i.planilha);

/** Só as 13 entradas das regras (sem a formação, que é descritiva). */
export function ruleInputs(inputs: GeoInputs & { formacao?: string }): GeoInputs {
  const out: GeoInputs = {};
  for (const key of NUMERIC_KEYS) if (inputs[key] !== undefined) out[key] = inputs[key];
  for (const key of CATEGORICAL_KEYS) if (inputs[key] !== undefined) out[key] = inputs[key];
  return out;
}

/** Quantas das 13 entradas são conhecidas. */
export const knownCount = (inputs: GeoInputs): number => Object.keys(ruleInputs(inputs)).length;

const FIELD_FLUID: Record<string, string> = { oleo: "oleo", gas: "gas", transicao: "oleo_gas" };

/**
 * Entradas de um campo da plataforma. Só o que o cadastro do campo tem: profundidade média,
 * grau API, tipo de fluido e as propriedades de reservatório. Litologias, falhas e fraturas
 * ficam como desconhecidas para o agente estimar.
 */
export function fieldInputs(field: Field): GeoInputs {
  const r = field.reservatorio ?? {};
  const inputs: GeoInputs = {};
  const set = <K extends keyof GeoInputs>(key: K, value: GeoInputs[K] | undefined) => {
    if (value !== undefined && value !== null && !(typeof value === "number" && !Number.isFinite(value))) {
      inputs[key] = value;
    }
  };
  set("profundidadeM", field.anpData?.profundidadeMediaM);
  set("grauApi", field.anpData?.grauApi);
  set("fluido", FIELD_FLUID[field.tipo]);
  set("porosidadePct", r.porosidadePct);
  set("permeabilidadeMd", r.permeabilidadeMd);
  set("espessuraReservatorioM", r.espessuraReservatorioM);
  set("seloEspessuraM", r.espessuraSeloM);
  set("viscosidadeCp", r.viscosidadeCp);
  return inputs;
}
