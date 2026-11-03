/**
 * Testes do lado do navegador do Agente Geológico: conversão dos campos da plataforma, leitura
 * do texto digitado e o cliente da API. O modelo de machine learning e as regras da planilha
 * são testados no back-end (backend/apps/geoagent/tests).
 */

import { describe, expect, it, vi } from "vitest";

import { GeoAgentClient } from "@/domain/geoagent/client";
import { fieldInputs } from "@/domain/geoagent/dataset";
import { numericInputText, parseNumericInput } from "@/domain/geoagent/parameters";
import { ApiClient } from "@/lib/api/ApiClient";
import type { Field } from "@/types/api";

import { PARTIAL_ANALYSIS } from "../support/geoagent";

describe("campos da plataforma", () => {
  it("converte o cadastro do campo nas entradas do agente", () => {
    const field = {
      id: "x",
      tipo: "transicao",
      anpData: { profundidadeMediaM: 1600, grauApi: 30.5 },
      reservatorio: { porosidadePct: 21, permeabilidadeMd: 400, espessuraSeloM: 45 },
    } as unknown as Field;
    expect(fieldInputs(field)).toEqual({
      profundidadeM: 1600,
      grauApi: 30.5,
      fluido: "oleo_gas",
      porosidadePct: 21,
      permeabilidadeMd: 400,
      seloEspessuraM: 45,
    });
  });
});

describe("cliente da API", () => {
  it("envia as entradas e o intervalo a excluir, e lê voto sem análogos como NaN", async () => {
    const noAnalogs = {
      ...PARTIAL_ANALYSIS,
      analogos: { analogs: [], usedKeys: [], pGo: { ...PARTIAL_ANALYSIS.analogos.pGo, ccs: null } },
    };
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(noAnalogs), { status: 200 }));
    const client = new GeoAgentClient(new ApiClient("", fetchImpl));

    const analysis = await client.analyze({ profundidadeM: 1200 }, "r84");

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/geoagent/analise/");
    expect(JSON.parse(String(init.body))).toEqual({ entradas: { profundidadeM: 1200 }, excluirId: "r84" });
    expect(Number.isNaN(analysis.analogos.pGo.ccs)).toBe(true);
  });

  it("monta a rota da validação", async () => {
    const fetchImpl = vi.fn(async (_url: string) => new Response("{}", { status: 200 }));
    await new GeoAgentClient(new ApiClient("", fetchImpl)).validate("perm");
    expect(fetchImpl.mock.calls[0]![0]).toBe("/api/geoagent/validacao/perm/");
  });
});

describe("entrada digitada", () => {
  it("lê números, faixas e vazios", () => {
    expect(parseNumericInput("12,5")).toBe(12.5);
    expect(parseNumericInput("1.448")).toBe(1448);
    expect(parseNumericInput("10 a 15")).toEqual({ min: 10, max: 15 });
    expect(parseNumericInput("15-10")).toEqual({ min: 10, max: 15 });
    expect(parseNumericInput("0,007")).toBe(0.007);
    expect(parseNumericInput("")).toBeUndefined();
    expect(parseNumericInput("abc")).toBeNull();
    expect(parseNumericInput(numericInputText({ min: 2.5, max: 11 }))).toEqual({ min: 2.5, max: 11 });
    expect(parseNumericInput(numericInputText(3290.5))).toBe(3290.5);
  });
});
