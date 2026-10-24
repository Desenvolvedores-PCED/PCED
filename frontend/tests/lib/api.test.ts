/**
 * Testes do cliente da API (src/lib/api/ApiClient.ts): formato de erro do back-end
 * ({"error": "...", "errors": {...}}), cabeçalhos dos POSTs e falha de rede.
 */

import { describe, expect, it } from "vitest";

import { ApiClient, ApiError, firstErrorMessage } from "@/lib/api/ApiClient";

interface Call {
  url: string;
  init: RequestInit & { headers: Record<string, string> };
}

/** fetch falso que devolve sempre a mesma resposta e guarda as chamadas. */
function fakeFetch(status: number, body: unknown) {
  const calls: Call[] = [];
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init: init as Call["init"] });
    return new Response(JSON.stringify(body), { status });
  };
  return Object.assign(fn, { calls });
}

describe("firstErrorMessage", () => {
  it("prefere a mensagem geral em error", () => {
    expect(firstErrorMessage({ error: "Limite diário atingido.", errors: { x: ["outro"] } })).toBe(
      "Limite diário atingido.",
    );
  });

  it("usa o primeiro erro de campo quando não há mensagem geral", () => {
    expect(firstErrorMessage({ errors: { email: ["E-mail inválido."] } })).toBe("E-mail inválido.");
    expect(firstErrorMessage({ errors: { email: [{ message: "Formato errado." }] } })).toBe(
      "Formato errado.",
    );
  });

  it("devolve null sem corpo ou sem erros", () => {
    expect(firstErrorMessage(null)).toBe(null);
    expect(firstErrorMessage({})).toBe(null);
  });
});

describe("ApiClient", () => {
  it("transforma 429 em ApiError com a mensagem do servidor", async () => {
    const client = new ApiClient("", fakeFetch(429, { error: "Você já manifestou interesse hoje." }));
    const err = await client.post("/demands/x/interest/").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(429);
    expect((err as ApiError).message).toBe("Você já manifestou interesse hoje.");
  });

  it("envia Content-Type: application/json só quando há corpo", async () => {
    const fetchFn = fakeFetch(201, { nome: "Ana" });
    const client = new ApiClient("https://api.exemplo.com/", fetchFn);

    await client.post("/rv-access/", { nome: "Ana" });
    expect(fetchFn.calls[0]?.url).toBe("https://api.exemplo.com/api/rv-access/");
    expect(fetchFn.calls[0]?.init.headers["Content-Type"]).toBe("application/json");
    expect(fetchFn.calls[0]?.init.body).toBe('{"nome":"Ana"}');

    await client.post("/demands/x/interest/");
    expect(fetchFn.calls[1]?.init.headers["Content-Type"]).toBeUndefined();
    expect(fetchFn.calls[1]?.init.body).toBeUndefined();
  });

  it("transforma falha de rede em ApiError com status 0", async () => {
    const client = new ApiClient("", async () => {
      throw new TypeError("Failed to fetch");
    });
    const err = await client.get("/pced-data/").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(0);
  });
});
