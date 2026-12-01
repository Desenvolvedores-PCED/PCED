/**
 * Números do Campo Escola Digital (faixa da landing), calculados a partir do conteúdo do site.
 *
 * Só entram dados reais: os campos ativos na demonstração (Quiambina e Fazenda Mamoeiro) e os
 * parceiros confirmados. Módulos e acervo ficam zerados até terem conteúdo real.
 */

import type { PcedData } from "@/types/api";

import { isPlaceholderSponsor } from "./sponsors";

/** Campos reais ativos na demonstração. */
const DEMO_FIELD_IDS: ReadonlySet<string> = new Set(["quiambina", "mamoeiro"]);

export interface Stats {
  fields: number;
  modules: number;
  papers: number;
  users: number;
  partners: number;
}

export function computeStats(data: Pick<PcedData, "fields" | "sponsors" | "usersCount">): Stats {
  return {
    fields: data.fields.filter((f) => DEMO_FIELD_IDS.has(f.id)).length,
    modules: 0,
    papers: 0,
    users: data.usersCount ?? 0,
    partners: data.sponsors.filter((s) => !isPlaceholderSponsor(s)).length,
  };
}
