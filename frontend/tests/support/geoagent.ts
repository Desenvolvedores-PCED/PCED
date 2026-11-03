/**
 * Respostas reais da API do Agente Geológico (geradas pelo back-end em Python) e um fetch
 * falso que as devolve, para testar o painel sem o Django no ar.
 *
 * Para regerar: com o Django rodando, salve GET /api/geoagent/, a análise do intervalo r84
 * (dados parciais, excluirId r84), a do r6 (13 dados, excluirId r6) e GET
 * /api/geoagent/validacao/perm/ em tests/support/geoagent/.
 */

import { vi } from "vitest";

import type { Analysis, GeoAgentMeta, ValidationReport } from "@/domain/geoagent/types";

import completeJson from "./geoagent/analysis-complete.json";
import partialJson from "./geoagent/analysis-partial.json";
import metaJson from "./geoagent/meta.json";
import validationJson from "./geoagent/validation-perm.json";

export const META = metaJson as unknown as GeoAgentMeta;
/** Intervalo de Sori (linha 84), com dados parciais: o caso inicial do painel. */
export const PARTIAL_ANALYSIS = partialJson as unknown as Analysis;
/** Intervalo r6 com os 13 dados: resultado exato da planilha. */
export const COMPLETE_ANALYSIS = completeJson as unknown as Analysis;
export const VALIDATION = validationJson as unknown as ValidationReport;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * Troca o fetch global por um que responde às rotas do agente. A análise devolve o caso
 * completo quando os 13 dados são enviados e o parcial nos demais. Devolve o mock (para
 * conferir as chamadas).
 */
export function mockGeoAgentApi({ analysisStatus = 200 }: { analysisStatus?: number } = {}) {
  const fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
    if (input.endsWith("/api/geoagent/")) return json(META);
    if (input.includes("/api/geoagent/validacao/")) return json(VALIDATION);
    if (input.endsWith("/api/geoagent/analise/")) {
      if (analysisStatus !== 200) return json({ error: "Você atingiu o limite." }, analysisStatus);
      const body = JSON.parse(String(init?.body)) as { entradas: Record<string, unknown> };
      return json(Object.keys(body.entradas).length === 13 ? COMPLETE_ANALYSIS : PARTIAL_ANALYSIS);
    }
    return json({ error: "não encontrado" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
