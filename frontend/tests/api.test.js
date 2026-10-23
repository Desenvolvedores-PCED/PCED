/**
 * Testes do cliente da API (src/core/ApiClient.js): formato de erro do
 * back-end ({"error": "...", "errors": {...}}) e cabeçalhos dos POSTs.
 */

import { describe, expect, it } from "vitest";
import { ApiClient, ApiError, firstErrorMessage } from "../src/core/ApiClient.js";

/** fetch falso que devolve sempre a mesma resposta e guarda a última chamada. */
function fakeFetch(status, body) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  fn.calls = calls;
  return fn;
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
    const err = await client.post("/demands/x/interest/").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(429);
    expect(err.message).toBe("Você já manifestou interesse hoje.");
  });

  it("envia Content-Type: application/json só quando há corpo", async () => {
    const fetchFn = fakeFetch(201, { nome: "Ana" });
    const client = new ApiClient("https://api.exemplo.com/", fetchFn);

    await client.post("/rv-access/", { nome: "Ana" });
    expect(fetchFn.calls[0].url).toBe("https://api.exemplo.com/api/rv-access/");
    expect(fetchFn.calls[0].init.headers["Content-Type"]).toBe("application/json");
    expect(fetchFn.calls[0].init.body).toBe('{"nome":"Ana"}');

    await client.post("/demands/x/interest/");
    expect(fetchFn.calls[1].init.headers["Content-Type"]).toBeUndefined();
    expect(fetchFn.calls[1].init.body).toBeUndefined();
  });
});
