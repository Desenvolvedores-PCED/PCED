/**
 * Serviço do assistente de IA.
 *
 * - GET /api/assistente/config/: se a IA está ativa e a chave pública do CAPTCHA.
 * - POST /api/assistente/: envia a pergunta e lê a resposta em streaming (SSE).
 *   Cada evento tem um "type": sources, delta, done, degraded, refusal ou error.
 */

import { apiClient } from "../core/ApiClient.js";
import { SseParser } from "../core/SseParser.js";

export class AssistantService {
  /** @param {import("../core/ApiClient.js").ApiClient} [client] */
  constructor(client = apiClient) {
    this.client = client;
  }

  /**
   * Configuração pública do assistente.
   * @returns {Promise<{ iaAtiva: boolean, turnstileSiteKey?: string }>}
   */
  fetchConfig() {
    return this.client.get("/assistente/config/");
  }

  /**
   * Envia uma pergunta e repassa cada evento da resposta a onEvent.
   * @param {{ pergunta: string, historico: Array<{role: string, content: string}>, captcha: string }} question
   * @param {(event: { type: string, [key: string]: any }) => void} onEvent
   * @param {AbortSignal} [signal] Permite cancelar a resposta.
   * @returns {Promise<void>} Resolve quando o stream termina.
   */
  async ask({ pergunta, historico, captcha }, onEvent, signal) {
    const response = await this.client.postStream(
      "/assistente/",
      { pergunta, historico, captcha },
      { signal, errorMessage: "Erro ao falar com o assistente." },
    );
    await SseParser.read(response.body, onEvent);
  }
}
