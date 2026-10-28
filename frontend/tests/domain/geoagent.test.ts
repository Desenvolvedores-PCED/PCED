/**
 * Testes do Agente Geológico (src/domain/geoagent): regras da planilha, modelo aprendido,
 * análogos, análise probabilística e validação cruzada.
 */

import { describe, expect, it } from "vitest";

import { AnalogFinder } from "@/domain/geoagent/AnalogFinder";
import { COMPLETE_INTERVALS, INTERVALS, fieldInputs, ruleInputs } from "@/domain/geoagent/dataset";
import { GeoAgent, crossValidate, sourceOf } from "@/domain/geoagent/GeoAgent";
import { type GeoSample, numericInputText, parseNumericInput } from "@/domain/geoagent/parameters";
import { createRng, fitLinear, leaveOneOut, predict, weightedQuantile } from "@/domain/geoagent/stats";
import { TECHNOLOGIES, TECHNOLOGY_BY_ID, applyRules } from "@/domain/geoagent/technologies";
import type { Field } from "@/types/api";

/**
 * A planilha tem uma segunda versão da regra de EOR-CO2 a partir da linha 25 (espessura
 * mínima de 6,7 m e viscosidade até 20 cP). O agente usa a versão das linhas 6 a 24.
 */
const isSecondEorVersion = (linha: number, tech: string, param: string) =>
  linha >= 25 && tech === "eor_co2" && (param === "espessuraReservatorio" || param === "viscosidade");

const agent = new GeoAgent();

describe("regras de geologia (iguais às da planilha)", () => {
  it("há intervalos completos suficientes para servir de gabarito", () => {
    expect(COMPLETE_INTERVALS.length).toBeGreaterThanOrEqual(25);
    expect(INTERVALS.length).toBeGreaterThan(COMPLETE_INTERVALS.length);
  });

  it("reproduz cada nota que a planilha calculou", () => {
    for (const interval of COMPLETE_INTERVALS) {
      for (const tech of TECHNOLOGIES) {
        const sample = ruleInputs(interval.entradas) as GeoSample;
        const result = applyRules(tech, sample);
        const expected = interval.planilha![tech.id];
        for (const [param, score] of Object.entries(result.notas)) {
          if (isSecondEorVersion(interval.linha, tech.id, param)) continue;
          expect([interval.id, tech.id, param, score]).toEqual([
            interval.id,
            tech.id,
            param,
            expected.notas[param as keyof typeof expected.notas],
          ]);
        }
      }
    }
  });

  it("reproduz nota total e descarte nas linhas da primeira versão", () => {
    for (const interval of COMPLETE_INTERVALS.filter((i) => i.linha < 25)) {
      for (const tech of TECHNOLOGIES) {
        const result = applyRules(tech, ruleInputs(interval.entradas) as GeoSample);
        expect(result.total).toBe(interval.planilha![tech.id].total);
        expect(result.descartado).toBe(interval.planilha![tech.id].descartado);
      }
    }
  });

  it("descarta quando algum parâmetro vale zero", () => {
    const base = ruleInputs(COMPLETE_INTERVALS[0]!.entradas) as GeoSample;
    const shallow = { ...base, profundidadeM: 500 };
    expect(applyRules(TECHNOLOGY_BY_ID.eor_co2, shallow).descartado).toBe(true);
    expect(applyRules(TECHNOLOGY_BY_ID.eor_co2, shallow).notas.profundidade).toBe(0);
  });
});

describe("estatística", () => {
  it("gera a mesma sequência para a mesma semente", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("ajusta uma reta exata e valida fora da amostra", () => {
    const X = [[1], [2], [3], [4], [5], [6]];
    const y = X.map(([x]) => 2 + 3 * x!);
    const model = fitLinear(X, y);
    expect(predict(model, [10])).toBeCloseTo(32, 2);
    expect(leaveOneOut(X, y).q2).toBeGreaterThan(0.999);
  });

  it("calcula quantis ponderados", () => {
    expect(weightedQuantile([1, 2, 3], [1, 1, 1], 0.5)).toBe(2);
    expect(weightedQuantile([1, 2, 3], [0, 0, 1], 0.1)).toBe(3);
  });
});

describe("modelo aprendido da bacia", () => {
  it("aprende que a porosidade cai com a profundidade e a permeabilidade sobe com a porosidade", () => {
    const poro = agent.model.node("porosidadePct")!;
    const perm = agent.model.node("permeabilidadeMd")!;
    expect(poro.parents.map((p) => p.label)).toEqual(["log profundidade"]);
    expect(poro.model.coef[1]).toBeLessThan(0);
    expect(perm.model.coef[1]).toBeGreaterThan(0);
    expect(perm.cv!.q2).toBeGreaterThan(0);
  });

  it("respeita os valores conhecidos e sorteia faixas dentro dos limites", () => {
    const rng = createRng(1);
    for (let i = 0; i < 200; i++) {
      const { sample } = agent.model.sample(
        { profundidadeM: 1500, porosidadePct: { min: 10, max: 15 } },
        rng,
      );
      expect(sample.profundidadeM).toBe(1500);
      expect(sample.porosidadePct).toBeGreaterThanOrEqual(10);
      expect(sample.porosidadePct).toBeLessThanOrEqual(15);
      expect(sample.permeabilidadeMd).toBeGreaterThan(0);
    }
  });
});

describe("análise do agente", () => {
  it("com os 13 dados devolve exatamente a planilha (probabilidade 0 ou 1)", () => {
    const interval = COMPLETE_INTERVALS.find((i) => i.linha < 25)!;
    const analysis = agent.analyze(interval.entradas, { samples: 300, excludeId: interval.id });
    for (const outcome of analysis.tecnologias) {
      const expected = interval.planilha![outcome.tech.id];
      expect(outcome.pGo).toBeCloseTo(expected.descartado ? 0 : 1, 10);
      expect(outcome.deterministico?.total).toBe(expected.total);
      expect(outcome.sensibilidadeDecisao).toEqual([]);
    }
  });

  it("com dados faltando dá probabilidades intermediárias e aponta o dado decisivo", () => {
    // Intervalo de Lagoa Verde (linha 31): só profundidade, fluido e porosidade
    const analysis = agent.analyze(
      { profundidadeM: 2102, fluido: "gas", porosidadePct: 10 },
      { samples: 1500 },
    );
    const ng = analysis.tecnologias.find((t) => t.tech.id === "usg_ng")!;
    expect(ng.pGo).toBeGreaterThan(0.05);
    expect(ng.pGo).toBeLessThan(0.95);
    expect(ng.deterministico).toBeNull();
    expect(ng.sensibilidadeDecisao[0]?.key).toBeDefined();
    // EOR-CO2 exige óleo: gás medido elimina em todos os cenários
    const eor = analysis.tecnologias.find((t) => t.tech.id === "eor_co2")!;
    expect(eor.pGo).toBe(0);
    expect(eor.parametros.find((p) => p.parametro === "fluido")!.fonte).toBe("medido");
    expect(analysis.leitura.length).toBeGreaterThanOrEqual(3);
  });

  it("é reproduzível com a mesma semente", () => {
    const inputs = { profundidadeM: 1200, fluido: "oleo" };
    const a = agent.analyze(inputs, { samples: 500, seed: 7 });
    const b = agent.analyze(inputs, { samples: 500, seed: 7 });
    expect(a.tecnologias.map((t) => t.pGo)).toEqual(b.tecnologias.map((t) => t.pGo));
  });

  it("um dado medido muda as estimativas dos que faltam", () => {
    const low = agent.analyze({ permeabilidadeMd: 0.05 }, { samples: 2000 });
    const high = agent.analyze({ permeabilidadeMd: 300 }, { samples: 2000 });
    const poro = (a: typeof low) => a.estimativas.find((e) => e.key === "porosidadePct")!.p50!;
    expect(poro(high)).toBeGreaterThan(poro(low));
  });

  it("classifica a origem de cada entrada", () => {
    const inputs = { profundidadeM: 1000, porosidadePct: { min: 10, max: 12 } };
    expect(sourceOf(inputs, "profundidadeM")).toBe("medido");
    expect(sourceOf(inputs, "porosidadePct")).toBe("faixa");
    expect(sourceOf(inputs, "fluido")).toBe("desconhecido");
  });
});

describe("análogos", () => {
  it("o intervalo mais parecido com ele mesmo é ele mesmo, e pode ser excluído", () => {
    const target = COMPLETE_INTERVALS[3]!;
    const finder = new AnalogFinder();
    expect(finder.find(target.entradas, 3).analogs[0]!.interval.id).toBe(target.id);
    expect(finder.find(target.entradas, 3, target.id).analogs.map((a) => a.interval.id)).not.toContain(
      target.id,
    );
  });

  it("sem nenhum dado não há análogos", () => {
    expect(new AnalogFinder().find({}).analogs).toEqual([]);
  });
});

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

describe("validação cruzada", () => {
  it("escondendo a permeabilidade, o agente supera o chute pela taxa da base", () => {
    const rows = crossValidate(["permeabilidadeMd"], { samples: 300 });
    expect(rows).toHaveLength(TECHNOLOGIES.length);
    const ng = rows.find((r) => r.tech.id === "usg_ng")!;
    expect(ng.brier).toBeLessThan(ng.brierBase);
    rows.forEach((r) => expect(r.acuracia).toBeGreaterThanOrEqual(0.5));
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
