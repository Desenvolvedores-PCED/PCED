/**
 * Serviço do assistente de IA.
 *
 * - GET /api/assistente/config/: se a IA está ativa e a chave pública do CAPTCHA.
 * - POST /api/assistente/: envia a pergunta e lê a resposta em streaming (SSE). Cada evento
 *   tem um "type": sources, delta, done, degraded, refusal ou error.
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";
import { SseParser } from "@/lib/api/SseParser";
import type { AssistantConfig, AssistantEvent, ChatTurn } from "@/types/api";

export interface AssistantQuestion {
  pergunta: string;
  historico: ChatTurn[];
  captcha: string;
}

export class AssistantService {
  constructor(private readonly client: ApiClient = apiClient) {}

  /** Configuração pública do assistente. */
  fetchConfig(): Promise<AssistantConfig> {
    return this.client.get<AssistantConfig>("/assistente/config/");
  }

  /** Envia uma pergunta e repassa cada evento da resposta a `onEvent`; resolve no fim do stream. */
  async ask(question: AssistantQuestion, onEvent: (event: AssistantEvent) => void, signal?: AbortSignal) {
    const response = await this.client.postStream("/assistente/", question, {
      signal,
      errorMessage: "Erro ao falar com o assistente.",
    });
    if (!response.body) throw new Error("Resposta do assistente sem conteúdo.");
    await SseParser.read<AssistantEvent>(response.body, onEvent);
  }
}
