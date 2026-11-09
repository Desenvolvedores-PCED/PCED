/**
 * Cliente HTTP da API do Django, usado no navegador.
 *
 * O site chama /api na mesma origem; o Next repassa ao Django (next.config.ts). Todas as
 * respostas de erro viram ApiError, com a mensagem amigável que o back-end mandou (quando
 * houver) e o status HTTP — inclusive 429 (limite de uso), cuja mensagem é mostrada ao
 * visitante.
 */

/** Erro de uma chamada à API, com o status HTTP e o corpo da resposta. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** Status HTTP (0 quando a rede falhou). */
    readonly status: number,
    readonly body: unknown = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Primeira mensagem de erro no formato do Django:
 * `{ "error": "mensagem" }` ou `{ "errors": { "campo": ["mensagem"] } }`.
 */
export function firstErrorMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const data = body as { error?: unknown; errors?: Record<string, unknown> };
  if (typeof data.error === "string") return data.error;
  if (!data.errors) return null;
  const first = Object.values(data.errors).flat()[0] as unknown;
  if (typeof first === "string") return first;
  if (first && typeof first === "object" && "message" in first) {
    const message = (first as { message: unknown }).message;
    return typeof message === "string" ? message : null;
  }
  return null;
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  /** Cabeçalhos extras (ex.: X-CSRFToken nas rotas da conta). */
  headers?: Record<string, string>;
}

export class ApiClient {
  private readonly baseUrl: string;

  /**
   * @param baseUrl origem da API; vazio = mesma origem do site
   * @param fetchImpl permite trocar o fetch nos testes
   */
  constructor(
    baseUrl = "",
    private readonly fetchImpl: FetchLike = (input, init) => fetch(input, init),
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  /** URL completa de um caminho da API, ex.: "/pced-data/". */
  url(path: string): string {
    return `${this.baseUrl}/api${path}`;
  }

  /** Requisição que devolve o JSON da resposta (ou lança ApiError). */
  async request<T>(
    path: string,
    { method = "GET", body, signal, headers: extra }: RequestOptions = {},
  ): Promise<T> {
    const headers: Record<string, string> = { Accept: "application/json", ...extra };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    let response: Response;
    try {
      response = await this.fetchImpl(this.url(path), {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal,
        credentials: "same-origin",
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      throw new ApiError("Não foi possível conectar ao servidor. Verifique sua conexão.", 0);
    }

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ApiError(
        firstErrorMessage(data) ?? `Erro ${response.status} ao acessar a API.`,
        response.status,
        data,
      );
    }
    return data as T;
  }

  get<T>(path: string, options?: { signal?: AbortSignal }): Promise<T> {
    return this.request<T>(path, { ...options, method: "GET" });
  }

  post<T>(
    path: string,
    body?: unknown,
    options?: { signal?: AbortSignal; headers?: Record<string, string> },
  ): Promise<T> {
    return this.request<T>(path, { ...options, method: "POST", body });
  }

  /** POST que devolve a resposta crua, para ler em streaming (Server-Sent Events). */
  async postStream(
    path: string,
    body: unknown,
    { signal, errorMessage }: { signal?: AbortSignal; errorMessage?: string } = {},
  ): Promise<Response> {
    const response = await this.fetchImpl(this.url(path), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(body),
      signal,
      credentials: "same-origin",
    });
    if (!response.ok) {
      const data: unknown = await response.json().catch(() => null);
      throw new ApiError(
        firstErrorMessage(data) ?? errorMessage ?? `Erro ${response.status} ao acessar a API.`,
        response.status,
        data,
      );
    }
    return response;
  }
}

/** Instância compartilhada pelo site (mesma origem). */
export const apiClient = new ApiClient();
