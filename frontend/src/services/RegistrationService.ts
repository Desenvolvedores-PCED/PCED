/**
 * Serviço das ações públicas dos visitantes:
 * - POST /api/rv-access/: cadastro de acesso aos ambientes em RV;
 * - POST /api/demands/<id>/interest/: manifestação de interesse numa demanda.
 *
 * Só os campos esperados pelo back-end são enviados (nada de repassar objetos inteiros).
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";
import type { DemandInterestResponse, RvAccessPayload, RvAccessResponse } from "@/types/api";

export class RegistrationService {
  constructor(private readonly client: ApiClient = apiClient) {}

  registerRvAccess({ nome, email, instituicao, perfil, origem }: RvAccessPayload): Promise<RvAccessResponse> {
    return this.client.post<RvAccessResponse>("/rv-access/", { nome, email, instituicao, perfil, origem });
  }

  expressInterest(demandId: string): Promise<DemandInterestResponse> {
    return this.client.post<DemandInterestResponse>(`/demands/${encodeURIComponent(demandId)}/interest/`);
  }
}
