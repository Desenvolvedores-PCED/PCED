/**
 * Chamadas à API do Agente Geológico (o modelo de machine learning roda no Django).
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";

import type { GeoInputs } from "./parameters";
import type { TechnologyId } from "./technologies";
import type { Analysis, GeoAgentMeta, ValidationReport } from "./types";

/** Resposta crua da análise: sem análogos, o voto vem como null (JSON não tem NaN). */
type RawAnalysis = Omit<Analysis, "analogos"> & {
  analogos: Omit<Analysis["analogos"], "pGo"> & { pGo: Record<TechnologyId, number | null> };
};

export class GeoAgentClient {
  constructor(private readonly api: ApiClient = apiClient) {}

  /** Intervalos de treino, regras das tecnologias, notas de auditoria e o resumo do modelo. */
  metadata(signal?: AbortSignal): Promise<GeoAgentMeta> {
    return this.api.get<GeoAgentMeta>("/geoagent/", { signal });
  }

  /**
   * Analisa um reservatório.
   * @param excludeId intervalo da própria base a tirar dos análogos (ao analisá-lo)
   */
  async analyze(inputs: GeoInputs, excludeId?: string, signal?: AbortSignal): Promise<Analysis> {
    const raw = await this.api.post<RawAnalysis>(
      "/geoagent/analise/",
      { entradas: inputs, ...(excludeId ? { excluirId: excludeId } : {}) },
      { signal },
    );
    const pGo = Object.fromEntries(
      Object.entries(raw.analogos.pGo).map(([id, p]) => [id, p ?? Number.NaN]),
    ) as Record<TechnologyId, number>;
    return { ...raw, analogos: { ...raw.analogos, pGo } };
  }

  /** Validação deixa-um-fora de um cenário de dados escondidos. */
  validate(scenario: string, signal?: AbortSignal): Promise<ValidationReport> {
    return this.api.get<ValidationReport>(`/geoagent/validacao/${encodeURIComponent(scenario)}/`, { signal });
  }
}

export const geoAgentClient = new GeoAgentClient();
