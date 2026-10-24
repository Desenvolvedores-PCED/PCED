/**
 * Números do Campo Escola Digital (faixa da landing), calculados a partir do conteúdo do site.
 */

import type { PcedData } from "@/types/api";

export interface Stats {
  fields: number;
  modules: number;
  papers: number;
  partners: number;
}

export function computeStats(data: Pick<PcedData, "fields" | "thematicModules" | "sponsors">): Stats {
  return {
    fields: data.fields.length,
    modules: data.thematicModules.length,
    papers: data.fields.reduce((sum, f) => sum + (f.academicPapers ?? []).length, 0),
    partners: data.sponsors.length,
  };
}
