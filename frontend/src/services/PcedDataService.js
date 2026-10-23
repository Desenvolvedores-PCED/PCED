/**
 * Serviço do conteúdo do site: equipe, parceiros, campos, módulos, regulação,
 * tecnologias do screening, demandas de colaboração e termo jurídico.
 *
 * Tudo vem de uma única rota (GET /api/pced-data/). A resposta é guardada em
 * memória, então vários componentes da mesma página podem pedir os dados sem
 * repetir a chamada.
 */

import { apiClient } from "../core/ApiClient.js";

export class PcedDataService {
  /** @param {import("../core/ApiClient.js").ApiClient} [client] */
  constructor(client = apiClient) {
    this.client = client;
    /** @type {Promise<any> | null} */
    this.cache = null;
  }

  /**
   * Carrega (uma vez) todo o conteúdo do site.
   * @returns {Promise<{
   *   researchTeam: any[], sponsors: any[], fields: any[], thematicModules: any[],
   *   screeningTechnologies: any[], regulatoryMilestones: any[],
   *   collaborationDemands: any[], legalInstrument: any | null
   * }>}
   */
  load() {
    if (!this.cache) {
      this.cache = this.client.get("/pced-data/").catch((err) => {
        this.cache = null; // permite tentar de novo depois de uma falha
        throw err;
      });
    }
    return this.cache;
  }
}

/**
 * Mostra um aviso fixo quando o conteúdo não pôde ser carregado do servidor.
 * @param {unknown} err Erro original (vai para o console, não para a tela).
 */
export function showLoadError(err) {
  console.error("Falha ao carregar dados da API:", err);
  const notice = document.createElement("div");
  notice.className = "api-error-notice";
  notice.setAttribute("role", "alert");
  notice.textContent =
    "Não foi possível carregar os dados do servidor. Verifique se o back-end está em execução e recarregue a página.";
  document.body.appendChild(notice);
}
