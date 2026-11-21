/**
 * Testes da busca por nome do mapa: lógica pura (src/domain/map/anpSearch.ts) e endereço.
 */

import { describe, expect, it } from "vitest";

import { anpSearchUrl, type AnpSearchResult } from "@/domain/map/anpLayers";
import {
  canSearch,
  flattenGroups,
  groupResults,
  matchRank,
  moveActive,
  normalizeName,
} from "@/domain/map/anpSearch";

function result(camada: string, titulo: string): AnpSearchResult {
  return { camada, tipo: camada, titulo, atributos: [], bbox: [-38.5, -12.7, -38.4, -12.6], geometria: null };
}

describe("normalizeName", () => {
  it("tira acento, caixa, espaços extras e o prefixo 'Campo de'", () => {
    expect(normalizeName("  Campo de   Água Grande ")).toBe("agua grande");
    expect(normalizeName("ÁGUA GRANDE")).toBe("agua grande");
    expect(normalizeName("Campo Fazenda Mamoeiro")).toBe("fazenda mamoeiro");
    expect(normalizeName("Bacia do Recôncavo")).toBe("reconcavo");
  });
});

describe("canSearch", () => {
  it("exige de 2 a 60 caracteres", () => {
    expect(canSearch("a")).toBe(false);
    expect(canSearch("  a  ")).toBe(false);
    expect(canSearch("ca")).toBe(true);
    expect(canSearch("x".repeat(60))).toBe(true);
    expect(canSearch("x".repeat(61))).toBe(false);
  });
});

describe("matchRank", () => {
  it("nome igual, começa com, palavra começa com, contém", () => {
    expect(matchRank("CANDEIAS", "Campo de Candeias")).toBe(0);
    expect(matchRank("CANDEIAS NORTE", "candeias")).toBe(1);
    expect(matchRank("FAZENDA CANDEIAS", "candeias")).toBe(2);
    expect(matchRank("XCANDEIAS", "candeias")).toBe(3);
  });
});

describe("groupResults", () => {
  it("agrupa na ordem Poços, Campos, Bacias, Blocos, ordena e numera em sequência", () => {
    const groups = groupResults(
      [
        result("blocos", "REC-T-1"),
        result("campos", "FAZENDA CANDEIAS"),
        result("campos", "CANDEIAS"),
        result("pocos", "1-CAN-1-BA"),
      ],
      "candeias",
    );
    expect(groups.map((g) => g.label)).toEqual(["Poços", "Campos", "Blocos"]);
    expect(groups[1]!.options.map((o) => [o.result.titulo, o.index])).toEqual([
      ["CANDEIAS", 1],
      ["FAZENDA CANDEIAS", 2],
    ]);
    expect(flattenGroups(groups).map((r) => r.titulo)).toEqual([
      "1-CAN-1-BA",
      "CANDEIAS",
      "FAZENDA CANDEIAS",
      "REC-T-1",
    ]);
  });

  it("sem resultados não há grupos", () => {
    expect(groupResults([], "x")).toEqual([]);
  });
});

describe("moveActive", () => {
  it("anda com as setas e dá a volta", () => {
    expect(moveActive(-1, 1, 3)).toBe(0);
    expect(moveActive(-1, -1, 3)).toBe(2);
    expect(moveActive(2, 1, 3)).toBe(0);
    expect(moveActive(0, -1, 3)).toBe(2);
    expect(moveActive(0, 1, 0)).toBe(-1);
  });
});

describe("anpSearchUrl", () => {
  it("manda o texto e as camadas da busca", () => {
    const url = new URL(anpSearchUrl(" Candeias "), "http://x");
    expect(url.pathname).toBe("/api/anp/busca/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "Candeias",
      camadas: "pocos,campos,bacias,blocos",
    });
  });
});
