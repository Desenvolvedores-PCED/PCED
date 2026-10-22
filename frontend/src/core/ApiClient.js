/**
 * Cliente HTTP da API do back-end Django.
 *
 * Em desenvolvimento o Vite faz proxy de /api para o Django (mesma origem).
 * Se o front-end for publicado em outra origem, defina VITE_API_URL
 * (ex.: https://api.exemplo.com) e o cliente passa a chamar esse endereço.
 *
 * Todas as respostas de erro viram ApiError, com a mensagem amigável que o
 * back-end mandou (quando houver) e o status HTTP.
 */

/** Erro de uma chamada à API, com o status HTTP e o corpo da resposta. */
export class ApiError extends Error {
  /**
   * @param {string} message Mensagem para mostrar ao usuário.
   * @param {number} status Status HTTP (0 quando a rede falhou).
   * @param {unknown} [body] Corpo JSON da resposta, se houver.
   */
  constructor(message, status, body = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Extrai a primeira mensagem de erro do formato do Django
 * ({ errors: { campo: ["mensagem"] } } ou { error: "mensagem" }).
 * @param {any} body
 * @returns {string | null}
 */
export function firstErrorMessage(body) {
  if (!body) return null;
  if (typeof body.error === "string") return body.error;
  const errors = body.errors;
  if (!errors) return null;
  const first = Object.values(errors).flat()[0];
  return typeof first === "string" ? first : (first && first.message) || null;
}

export class ApiClient {
  /**
   * @param {string} [baseUrl] Origem da API; vazio = mesma origem do site.
   * @param {typeof fetch} [fetchImpl] Permite trocar o fetch nos testes.
   */
  constructor(baseUrl = import.meta.env.VITE_API_URL || "", fetchImpl = (...args) => fetch(...args)) {
    this.baseUrl = String(baseUrl).replace(/\/$/, "");
    this.fetch = fetchImpl;
  }

  /**
   * Monta a URL completa de um caminho da API.
   * @param {string} path Ex.: "/pced-data/".
   * @returns {string}
   */
  url(path) {
    return `${this.baseUrl}/api${path}`;
  }

  /**
   * Faz uma requisição e devolve o JSON da resposta.
   * @param {string} path
   * @param {{ method?: string, body?: unknown, signal?: AbortSignal }} [options]
   * @returns {Promise<any>}
   * @throws {ApiError}
   */
  async request(path, { method = "GET", body, signal } = {}) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await this.fetch(this.url(path), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
      credentials: "same-origin",
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        firstErrorMessage(data) || `Erro ${response.status} ao acessar a API.`,
        response.status,
        data,
      );
    }
    return data;
  }

  /**
   * GET que devolve JSON.
   * @param {string} path
   * @param {{ signal?: AbortSignal }} [options]
   */
  get(path, options) {
    return this.request(path, { ...options, method: "GET" });
  }

  /**
   * POST com corpo JSON que devolve JSON.
   * @param {string} path
   * @param {unknown} [body]
   * @param {{ signal?: AbortSignal }} [options]
   */
  post(path, body, options) {
    return this.request(path, { ...options, method: "POST", body });
  }

  /**
   * POST que devolve a resposta crua, para ler em streaming (ex.: SSE).
   * @param {string} path
   * @param {unknown} body
   * @param {{ accept?: string, signal?: AbortSignal, errorMessage?: string }} [options]
   * @returns {Promise<Response>}
   * @throws {ApiError} Se o status não for 2xx.
   */
  async postStream(path, body, { accept = "text/event-stream", signal, errorMessage } = {}) {
    const response = await this.fetch(this.url(path), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: accept },
      body: JSON.stringify(body),
      signal,
      credentials: "same-origin",
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new ApiError(
        firstErrorMessage(data) || errorMessage || `Erro ${response.status} ao acessar a API.`,
        response.status,
        data,
      );
    }
    return response;
  }
}

/** Instância compartilhada pelas páginas. */
export const apiClient = new ApiClient();
