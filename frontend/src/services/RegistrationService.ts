/**
 * Serviço das ações públicas dos visitantes:
 * - POST /api/rv-access/: cadastro unificado da plataforma (perfil individual ou institucional);
 * - POST /api/demands/<id>/interest/: manifestação de interesse numa demanda.
 *
 * Só os campos esperados pelo back-end são enviados (nada de repassar objetos inteiros).
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";
import type { DemandInterestResponse, RvAccessPayload, RvAccessResponse } from "@/types/api";

export class RegistrationService {
  constructor(private readonly client: ApiClient = apiClient) {}

  registerRvAccess(payload: RvAccessPayload): Promise<RvAccessResponse> {
    const {
      nome,
      email,
      instituicao,
      perfil,
      origem,
      tipo_conta,
      categoria,
      cargo,
      area_atuacao,
      curso,
      nivel_formacao,
      pais,
      estado,
      aceite_termos,
    } = payload;
    return this.client.post<RvAccessResponse>("/rv-access/", {
      nome,
      email,
      instituicao,
      perfil,
      origem,
      tipo_conta,
      categoria,
      cargo,
      area_atuacao,
      curso,
      nivel_formacao,
      pais,
      estado,
      aceite_termos,
    });
  }

  expressInterest(demandId: string): Promise<DemandInterestResponse> {
    return this.client.post<DemandInterestResponse>(`/demands/${encodeURIComponent(demandId)}/interest/`);
  }
}
