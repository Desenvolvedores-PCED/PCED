/**
 * Testes do screening multicritério: motor Go/No-Go + Desempenho (MethodEngine), modelo de
 * ranking (ScreeningModel) e relatório (ReportGenerator), em src/domain/screening.
 */

import { describe, expect, it } from "vitest";

import {
  STATUS,
  describeCriterion,
  evaluateRule,
  performanceScores,
  readValue,
} from "@/domain/screening/MethodEngine";
import { ReportGenerator } from "@/domain/screening/ReportGenerator";
import { CRITERIA, DEFAULT_WEIGHTS, ScreeningModel } from "@/domain/screening/ScreeningModel";
import type { CriterionKey, Field, GoNoGoRule, ScreeningParameter, ScreeningTechnology } from "@/types/api";

/** Notas iguais em todos os critérios. */
const flat = (value: number) =>
  Object.fromEntries(CRITERIA.map(({ key }) => [key, value])) as Record<CriterionKey, number>;

const tech = (
  partial: Partial<ScreeningTechnology> & Pick<ScreeningTechnology, "id">,
): ScreeningTechnology => ({
  nome: partial.id,
  descricao: "",
  tag: "",
  potencialBacia: "",
  cor: "",
  criteriosBase: flat(70),
  dataGaps: [],
  ...partial,
});

/** Campo mínimo para os testes (o resto do contrato não importa aqui). */
const field = (partial: Partial<Field> & Pick<Field, "id">): Field =>
  ({ nome: partial.id, tipo: "oleo", anpData: {}, reservatorio: {}, ...partial }) as Field;

const technologies = [
  tech({ id: "ccus", nome: "CCUS", tag: "Carbono", criteriosBase: flat(90), dataGaps: ["Selo"] }),
  tech({ id: "ugs", nome: "Armazenamento de Gás", tag: "Gás", criteriosBase: flat(80) }),
  tech({ id: "eor", nome: "EOR", tag: "Óleo", criteriosBase: flat(60) }),
];
const fields = [
  field({ id: "miranga", anpData: { profundidadeMediaM: 1500 } }),
  field({ id: "raso", anpData: { profundidadeMediaM: 600 } }),
  field({ id: "mamoeiro", tipo: "gas", anpData: { profundidadeMediaM: 1200 } }),
];

describe("ScreeningModel.weightedScore", () => {
  it("é a média ponderada arredondada", () => {
    expect(
      ScreeningModel.weightedScore(
        { geologiaSelo: 100, viabilidadeTecnica: 50 },
        { geologiaSelo: 1, viabilidadeTecnica: 3 },
      ),
    ).toBe(63); // 62,5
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

// Catálogo mínimo do método (mesmo formato da API)
const param = (
  p: Partial<ScreeningParameter> & Pick<ScreeningParameter, "id" | "tema" | "tipo" | "origem">,
) => ({ nome: p.id, unidade: "", sentido: "", descricao: "", ...p }) as ScreeningParameter;
const parameters = [
  param({
    id: "profundidade",
    nome: "Profundidade",
    tema: "geologiaSelo",
    tipo: "gng",
    unidade: "m",
    origem: "anpData.profundidadeMediaM",
  }),
  param({ id: "tipo-fluido", nome: "Tipo de fluido", tema: "geologiaSelo", tipo: "gng", origem: "tipo" }),
  param({
    id: "permeabilidade",
    nome: "Permeabilidade",
    tema: "geologiaSelo",
    tipo: "gng",
    unidade: "mD",
    origem: "reservatorio.permeabilidadeMd",
  }),
  param({
    id: "volume",
    nome: "Volume acumulado",
    tema: "viabilidadeTecnica",
    tipo: "desempenho",
    unidade: "MMbbl",
    origem: "anpData.volumeAcumuladoMmbo",
    sentido: "maior",
  }),
  param({
    id: "pocos",
    nome: "Poços",
    tema: "segurancaRiscos",
    tipo: "desempenho",
    origem: "anpData.pocosAtivos+anpData.pocosInjetores",
    sentido: "menor",
  }),
];
const references = [{ id: "ramirez2010", citacao: "Ramírez et al. (2010)", url: "" }];
const ccusRules: GoNoGoRule[] = [
  {
    parametro: "profundidade",
    aprova: { min: 800, max: 2500 },
    incerto: { min: 800, max: 4000 },
    fonte: "ramirez2010",
  },
  { parametro: "permeabilidade", aprova: { min: 200 }, incerto: { min: 10 }, fonte: "ramirez2010" },
];
const ugsRules: GoNoGoRule[] = [
  { parametro: "tipo-fluido", aprova: ["gas"], incerto: ["oleo", "transicao"] },
];
const methodTechs = [
  { ...technologies[0]!, regras: ccusRules, maturidade: { nivel: "comprovada" as const } },
  { ...technologies[1]!, regras: ugsRules, maturidade: { nivel: "madura" as const } },
  tech({ id: "h2", nome: "H2", tag: "Vetor", regras: [], maturidade: { nivel: "piloto" } }),
];
const methodFields = [
  field({
    id: "miranga",
    tipo: "transicao",
    anpData: { profundidadeMediaM: 1600, volumeAcumuladoMmbo: 200, pocosAtivos: 30, pocosInjetores: 6 },
    reservatorio: { permeabilidadeMd: 400 },
  }),
  field({
    id: "raso",
    anpData: { profundidadeMediaM: 250, volumeAcumuladoMmbo: 50, pocosAtivos: 10, pocosInjetores: 0 },
    reservatorio: { permeabilidadeMd: 600 },
  }),
  field({
    id: "semdado",
    tipo: "gas",
    anpData: { profundidadeMediaM: 3000, volumeAcumuladoMmbo: 0, pocosAtivos: 0, pocosInjetores: 0 },
    reservatorio: {},
  }),
];
const methodModel = () =>
  new ScreeningModel({ technologies: methodTechs, fields: methodFields, parameters, references });
const find = (results: ReturnType<ScreeningModel["compute"]>, id: string) => {
  const found = results.find((r) => r.id === id);
  if (!found) throw new Error(`tecnologia ${id} ausente`);
  return found;
};

describe("MethodEngine: regras Go/No-Go", () => {
  it("lê valores aninhados e soma caminhos com +", () => {
    const f = methodFields[0]!;
    expect(readValue(f, "anpData.profundidadeMediaM")).toBe(1600);
    expect(readValue(f, "anpData.pocosAtivos+anpData.pocosInjetores")).toBe(36);
    expect(readValue(f, "anpData.inexistente")).toBeUndefined();
    expect(readValue(f, "anpData.pocosAtivos+anpData.inexistente")).toBeUndefined();
  });

  it("classifica: dentro da faixa, incerto, fora e sem dado", () => {
    const rule = ccusRules[0]!;
    expect(evaluateRule(rule, 1600)).toBe(STATUS.PASS);
    expect(evaluateRule(rule, 3000)).toBe(STATUS.UNCERTAIN);
    expect(evaluateRule(rule, 250)).toBe(STATUS.FAIL);
    expect(evaluateRule(rule, undefined)).toBe(STATUS.MISSING);
    expect(evaluateRule(ugsRules[0]!, "gas")).toBe(STATUS.PASS);
    expect(evaluateRule(ugsRules[0]!, "oleo")).toBe(STATUS.UNCERTAIN);
    expect(evaluateRule(ugsRules[0]!, "opc")).toBe(STATUS.FAIL);
  });

  it("descreve o critério para o usuário", () => {
    expect(describeCriterion({ min: 800, max: 2500 }, "m")).toBe("≥ 800 e ≤ 2.500 m");
    expect(describeCriterion(["gas", "oleo"])).toBe("gás, óleo");
  });

  it("desempenho: melhor campo = 1; menor-melhor tolera zero", () => {
    const volume = performanceScores(parameters[3]!, methodFields);
    expect(volume.get("miranga")).toBe(1);
    expect(volume.get("raso")).toBe(0.25);
    const pocos = performanceScores(parameters[4]!, methodFields);
    expect(pocos.get("semdado")).toBe(1); // nenhum poço é o melhor
    expect(pocos.get("raso")).toBe(1); // menor valor positivo é a régua
    expect(pocos.get("miranga")).toBeCloseTo(10 / 36);
  });
});

describe("ScreeningModel com o método", () => {
  it("elimina a tecnologia que reprova num critério Go/No-Go e explica o motivo", () => {
    const ccus = find(methodModel().compute("raso"), "ccus");
    expect(ccus.eliminada).toBe(true);
    expect(ccus.finalScore).toBe(0);
    expect(ccus.motivosEliminacao.map((e) => e.parametro)).toEqual(["profundidade"]);
    expect(ccus.motivosEliminacao[0]?.fonte).toBe("Ramírez et al. (2010)");
  });

  it("coloca as eliminadas depois das viáveis", () => {
    const ids = methodModel()
      .compute("raso")
      .map((r) => [r.id, r.eliminada] as const);
    expect(ids.at(-1)).toEqual(["ccus", true]);
    expect(ids.slice(0, -1).every(([, out]) => !out)).toBe(true);
  });

  it("valor ausente vale 0,5 e não elimina", () => {
    const ccus = find(methodModel().compute("semdado"), "ccus");
    expect(ccus.eliminada).toBe(false);
    const perm = ccus.avaliacoes.find((e) => e.parametro === "permeabilidade");
    expect(perm?.status).toBe(STATUS.MISSING);
    expect(perm?.score).toBe(0.5);
  });

  it("nota do tema = média da referência da tecnologia com os parâmetros do campo", () => {
    // Geologia: referência 90 + profundidade 1 + permeabilidade 1 => (0,9 + 1 + 1) / 3
    const ccus = find(methodModel().compute("miranga"), "ccus");
    expect(ccus.adjustedCriteria.geologiaSelo).toBe(Math.round((2.9 / 3) * 100));
    expect(ScreeningModel.themeScores(technologies[0]!).geologiaSelo).toBe(90); // sem parâmetros: só a referência
  });

  it("filtra por maturidade (só comprovadas ou maduras)", () => {
    const model = methodModel();
    expect(model.compute("miranga").some((r) => r.id === "h2")).toBe(true);
    expect(model.compute("miranga", DEFAULT_WEIGHTS, true).some((r) => r.id === "h2")).toBe(false);
    expect(ScreeningModel.maturityLabel("piloto")).toBe("Prospectiva (pilotos)");
  });

  it("sem catálogo, usa só as notas de referência (compatível com dados antigos)", () => {
    const model = new ScreeningModel({ technologies, fields });
    expect(model.compute("miranga").map((r) => [r.id, r.finalScore])).toEqual([
      ["ccus", 90],
      ["ugs", 80],
      ["eor", 60],
    ]);
  });

  it("os pesos entram no cálculo sem alterar o padrão", () => {
    const model = methodModel();
    const geologyOnly = {
      ...DEFAULT_WEIGHTS,
      viabilidadeTecnica: 0,
      superficieDutos: 0,
      meioAmbiente: 0,
      segurancaRiscos: 0,
      aspectosSociais: 0,
      economiaCapex: 0,
      regulacaoMarco: 0,
    };
    const ccus = find(model.compute("miranga", geologyOnly), "ccus");
    expect(ccus.finalScore).toBe(ccus.adjustedCriteria.geologiaSelo);
    expect(DEFAULT_WEIGHTS.geologiaSelo).toBe(90);
  });

  it("campo inicial é Miranga quando existe", () => {
    expect(new ScreeningModel({ technologies, fields }).defaultFieldId()).toBe("miranga");
    expect(new ScreeningModel({ technologies, fields: [fields[1]!] }).defaultFieldId()).toBe("raso");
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
      technologies: [{ ...technologies[0]!, nome: evil, dataGaps: [evil] }],
      fields,
    }).compute("miranga");
    const report = String(
      ReportGenerator.build({
        field: field({ id: "x", nome: evil, operador: evil }),
        results,
        stylesheetUrl: "https://site/screening-report.css",
      }),
    );
    expect(report).not.toContain("<img");
    expect(report).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(report).toContain('<link rel="stylesheet" href="https://site/screening-report.css" />');
    expect(report).not.toContain("<style");
    expect(report).not.toContain("<script");
  });

  it("lista eliminadas com o motivo, a maturidade e as referências (escapadas)", () => {
    const results = methodModel().compute("raso");
    const report = String(
      ReportGenerator.build({
        field: field({
          id: "raso",
          nome: "Raso",
          operador: "X",
          reservatorio: { fonte: "Valores ilustrativos" },
        }),
        results,
        references: [{ id: "x", citacao: "<b>Autor</b> (2020)", url: "" }],
        stylesheetUrl: "https://site/screening-report.css",
      }),
    );
    expect(report).toContain("Tecnologias Eliminadas pelos Critérios Go/No-Go");
    expect(report).toContain("Profundidade 250 m (exige ≥ 800 e ≤ 2.500 m)");
    expect(report).toContain("Comprovada");
    expect(report).toContain("Valores ilustrativos");
    expect(report).toContain("&lt;b&gt;Autor&lt;/b&gt; (2020)");
  });
});
