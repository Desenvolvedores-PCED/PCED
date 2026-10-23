/**
 * Testes do cálculo do screening multicritério
 * (src/components/screening/ScreeningModel.js) e do relatório gerado.
 */

import { describe, expect, it } from "vitest";
import { CRITERIA, DEFAULT_WEIGHTS, ScreeningModel } from "../src/components/screening/ScreeningModel.js";
import { ReportGenerator } from "../src/components/screening/ReportGenerator.js";

/** Notas iguais em todos os critérios. */
const flat = (value) => Object.fromEntries(CRITERIA.map(({ key }) => [key, value]));

const technologies = [
  { id: "ccus", nome: "CCUS", tag: "Carbono", criteriosBase: flat(90), dataGaps: ["Selo"] },
  { id: "ugs", nome: "Armazenamento de Gás", tag: "Gás", criteriosBase: flat(80), dataGaps: [] },
  { id: "eor", nome: "EOR", tag: "Óleo", criteriosBase: flat(60), dataGaps: [] },
];

const field = (id, tipo, profundidadeMediaM) => ({ id, nome: id, tipo, anpData: { profundidadeMediaM } });
const fields = [field("miranga", "oleo", 1500), field("raso", "oleo", 600), field("mamoeiro", "gas", 1200)];

describe("ScreeningModel.weightedScore", () => {
  it("é a média ponderada arredondada", () => {
    const weights = { geologiaSelo: 1, viabilidadeTecnica: 3 };
    expect(ScreeningModel.weightedScore({ geologiaSelo: 100, viabilidadeTecnica: 50 }, weights)).toBe(63); // 62,5
  });

  it("usa 70 para critério sem nota", () => {
    expect(ScreeningModel.weightedScore({}, { geologiaSelo: 10 })).toBe(70);
  });

  it("com notas iguais, a aderência é a própria nota (qualquer peso)", () => {
    expect(ScreeningModel.weightedScore(flat(77), DEFAULT_WEIGHTS)).toBe(77);
  });

  it("peso 0 tira o critério da conta (não passa de 100%)", () => {
    expect(
      ScreeningModel.weightedScore(
        { geologiaSelo: 90, viabilidadeTecnica: 40 },
        { geologiaSelo: 100, viabilidadeTecnica: 0 },
      ),
    ).toBe(90);
  });

  it("com todos os pesos em 0, a aderência é 0", () => {
    expect(ScreeningModel.weightedScore(flat(80), { geologiaSelo: 0, viabilidadeTecnica: 0 })).toBe(0);
  });

  it("nota 0 continua 0 (não vira o padrão de critério sem nota)", () => {
    expect(ScreeningModel.weightedScore({ geologiaSelo: 0 }, { geologiaSelo: 10 })).toBe(0);
  });

  it("nunca sai do intervalo 0-100", () => {
    for (const weights of [
      { geologiaSelo: 0, viabilidadeTecnica: 100 },
      { geologiaSelo: 5, viabilidadeTecnica: 0 },
    ]) {
      const score = ScreeningModel.weightedScore({ geologiaSelo: 100, viabilidadeTecnica: 100 }, weights);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
  });
});

describe("ScreeningModel.adjustCriteria", () => {
  it("penaliza CCUS em reservatório raso (< 800 m)", () => {
    const adjusted = ScreeningModel.adjustCriteria(technologies[0], fields[1]);
    expect(adjusted.geologiaSelo).toBe(65);
    expect(adjusted.viabilidadeTecnica).toBe(70);
    expect(technologies[0].criteriosBase.geologiaSelo).toBe(90); // não altera o original
  });

  it("não penaliza CCUS em reservatório profundo nem sem campo (1500 m)", () => {
    expect(ScreeningModel.adjustCriteria(technologies[0], fields[0]).geologiaSelo).toBe(90);
    expect(ScreeningModel.adjustCriteria(technologies[0], undefined).geologiaSelo).toBe(90);
  });

  it("dá bônus de infraestrutura ao armazenamento de gás em campo de gás", () => {
    const adjusted = ScreeningModel.adjustCriteria(technologies[1], fields[2]);
    expect(adjusted.superficieDutos).toBe(98);
    expect(adjusted.viabilidadeTecnica).toBe(96);
  });
});

describe("ScreeningModel.compute", () => {
  it("ordena as tecnologias da maior para a menor aderência", () => {
    const model = new ScreeningModel({ technologies, fields });
    expect(model.compute().map((r) => [r.id, r.finalScore])).toEqual([
      ["ccus", 90],
      ["ugs", 80],
      ["eor", 60],
    ]);
  });

  it("recalcula ao trocar o campo e os pesos", () => {
    const model = new ScreeningModel({ technologies, fields });
    model.selectField("raso");
    const ccus = model.compute().find((r) => r.id === "ccus");
    // Geologia 65 e engenharia 70; demais 90; pesos padrão (90, 85, 80, 90, 85, 75, 70, 80)
    expect(ccus.finalScore).toBe(Math.round((65 * 90 + 70 * 85 + 90 * (80 + 90 + 85 + 75 + 70 + 80)) / 655));

    model.setWeight("geologiaSelo", 100);
    expect(model.weights.geologiaSelo).toBe(100);
    expect(DEFAULT_WEIGHTS.geologiaSelo).toBe(90); // padrão não é alterado
  });

  it("começa no campo miranga", () => {
    expect(new ScreeningModel({ technologies, fields }).field.id).toBe("miranga");
  });
});

describe("ScreeningModel: rótulos", () => {
  it("classifica a nota em faixas", () => {
    expect(ScreeningModel.scoreBand(80)).toBe("high");
    expect(ScreeningModel.scoreBand(79)).toBe("mid");
    expect(ScreeningModel.scoreBand(70)).toBe("mid");
    expect(ScreeningModel.scoreBand(69)).toBe("low");
  });

  it("nomeia as posições do ranking", () => {
    expect(ScreeningModel.rankLabel(0)).toBe("1º · Recomendação Principal");
    expect(ScreeningModel.rankLabel(2)).toBe("3º · Alternativa");
    expect(ScreeningModel.rankLabel(4)).toBe("5ª Posição");
  });
});

describe("ReportGenerator.build", () => {
  it("escapa os dados da API no relatório", () => {
    const evil = '<img src=x onerror="alert(1)">';
    const results = new ScreeningModel({
      technologies: [{ ...technologies[0], nome: evil, dataGaps: [evil] }],
      fields,
    }).compute();
    const report = String(
      ReportGenerator.build({
        field: { nome: evil, operador: evil },
        results,
        stylesheetUrl: "https://site/screening-report.css",
      }),
    );
    expect(report).not.toContain("<img");
    expect(report).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(report).toContain('<link rel="stylesheet" href="https://site/screening-report.css" />');
    expect(report).not.toContain("<style");
  });
});
