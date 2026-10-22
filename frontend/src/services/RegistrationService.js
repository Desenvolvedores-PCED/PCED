/**
 * Serviço de cadastros feitos pelos visitantes:
 * - POST /api/rv-access/: cadastro de acesso aos ambientes em RV;
 * - POST /api/demands/<id>/interest/: manifestação de interesse numa demanda.
 */

import { apiClient } from "../core/ApiClient.js";

export class RegistrationService {
  /** @param {import("../core/ApiClient.js").ApiClient} [client] */
  constructor(client = apiClient) {
    this.client = client;
  }

  /**
   * Cadastra um visitante para acesso aos ambientes em RV.
   * Só os campos esperados pelo back-end são enviados.
   * @param {{ nome: string, email: string, instituicao: string, perfil?: string, origem?: string }} data
   * @returns {Promise<{ nome: string, perfil: string }>}
   */
  registerRvAccess({ nome, email, instituicao, perfil, origem }) {
    return this.client.post("/rv-access/", { nome, email, instituicao, perfil, origem });
  }

  /**
   * Registra interesse numa demanda de colaboração.
   * @param {string} demandId
   * @returns {Promise<{ interessados: number }>}
   */
  expressInterest(demandId) {
    return this.client.post(`/demands/${encodeURIComponent(demandId)}/interest/`);
  }
}
