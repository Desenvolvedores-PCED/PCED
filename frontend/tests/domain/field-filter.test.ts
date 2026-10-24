/**
 * Testes do filtro de campos do mapa (src/domain/map/FieldFilter.ts).
 */

import { describe, expect, it } from "vitest";

import { FieldFilter } from "@/domain/map/FieldFilter";

const fields = [
  { tipo: "oleo", metodoElevacao: "BM" },
  { tipo: "gas", metodoElevacao: "GasStation" },
  { tipo: "oleo", metodoElevacao: "BCS" },
] as const;

describe("FieldFilter", () => {
  it("sem filtro, todos os campos passam", () => {
    const filter = new FieldFilter();
    expect(filter.active).toBe(false);
    expect(filter.count([...fields])).toBe(3);
  });

  it("combina tipo e método (E lógico)", () => {
    const filter = new FieldFilter().withCategory("oleo").withMethod("BM");
    expect(filter.count([...fields])).toBe(1);
    expect(
      new FieldFilter()
        .withCategory("gas")
        .withMethod("BM")
        .count([...fields]),
    ).toBe(0);
  });

  it("é imutável: cada mudança devolve um filtro novo", () => {
    const base = new FieldFilter();
    const oil = base.withCategory("oleo");
    expect(base.category).toBe("all");
    expect(oil.category).toBe("oleo");
    expect(oil.withCategory("").category).toBe("all");
  });
});
