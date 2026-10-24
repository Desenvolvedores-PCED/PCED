import { barHeights, formatTrend, productionTrend } from "@/domain/field/production";

describe("barHeights", () => {
  it("é proporcional ao maior mês, com mínimo de 15%", () => {
    expect(barHeights([50, 100, 5])).toEqual([50, 100, 15]);
  });

  it("não divide por zero com histórico zerado ou vazio", () => {
    expect(barHeights([0, 0])).toEqual([15, 15]);
    expect(barHeights([])).toEqual([]);
  });
});

describe("productionTrend", () => {
  it("compara o último mês com o primeiro", () => {
    expect(productionTrend([100, 90, 110])).toEqual({ label: "Alta", changePct: 10 });
    expect(productionTrend([100, 120, 80])).toEqual({ label: "Queda", changePct: -20 });
  });

  it("considera estável uma variação menor que 2%", () => {
    expect(productionTrend([1000, 1018])?.label).toBe("Estável");
  });

  it("sem dados suficientes devolve null", () => {
    expect(productionTrend([])).toBeNull();
    expect(productionTrend([100])).toBeNull();
    expect(productionTrend([0, 50])).toBeNull();
  });

  it("formata com sinal e vírgula decimal", () => {
    expect(formatTrend({ label: "Estável", changePct: 1.8 })).toBe("Estável (+1,8%)");
    expect(formatTrend({ label: "Queda", changePct: -20 })).toBe("Queda (-20%)");
  });
});
