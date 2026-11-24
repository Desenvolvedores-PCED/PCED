/**
 * Testes da apresentação dos itens da ANP na gaveta (src/domain/map/anpFeatures.ts).
 */

import { describe, expect, it } from "vitest";

import {
  assistantQuestion,
  featureActions,
  featureLayout,
  sortBySpecificity,
} from "@/domain/map/anpFeatures";
import type { AnpFeature } from "@/domain/map/anpLayers";

const attr = (chave: string, rotulo: string, valor: string) => ({ chave, rotulo, valor });

const WELL: AnpFeature = {
  camada: "pocos",
  tipo: "Poço",
  titulo: "7-TQ-6-BA",
  atributos: [
    attr("campo_nome", "Campo", "TAQUIPE"),
    attr("bacia_nome", "Bacia", "Recôncavo"),
    attr("categoria", "Categoria", "desenvolvimento"),
    attr("profundidade", "Profundidade (m)", "1184"),
    attr("titularidade", "Titularidade", "Público"),
    attr("cadastro", "Cadastro ANP", "202400113900"),
  ],
};

const FIELD: AnpFeature = {
  camada: "campos",
  tipo: "Campo de produção",
  titulo: "TAQUIPE",
  atributos: [attr("ETAPA", "Etapa", "Produção"), attr("NOM_BACIA", "Bacia", "Recôncavo")],
};

const BASIN: AnpFeature = {
  camada: "bacias",
  tipo: "Bacia sedimentar",
  titulo: "Bacia do Recôncavo",
  atributos: [],
};
const PIPE: AnpFeature = { camada: "dutos", tipo: "Duto", titulo: "Duto", atributos: [] };

describe("sortBySpecificity", () => {
  it("poço > instalação > duto > campo > bloco > sísmica > bacia, mantendo a ordem nos empates", () => {
    const other = { ...WELL, titulo: "outro" };
    expect(sortBySpecificity([BASIN, FIELD, WELL, PIPE, other]).map((i) => i.titulo)).toEqual([
      "7-TQ-6-BA",
      "outro",
      "Duto",
      "TAQUIPE",
      "Bacia do Recôncavo",
    ]);
  });

  it("camadas desconhecidas vão para o fim", () => {
    const unknown = { ...BASIN, camada: "nova" };
    expect(sortBySpecificity([unknown, BASIN])[0]).toBe(BASIN);
  });
});

describe("featureLayout", () => {
  it("poço: selo, subtítulo Campo • Bacia, grade fixa e o resto no card", () => {
    const layout = featureLayout(WELL);
    expect(layout.badge).toBe("Poço • ANP / GeoMaps");
    expect(layout.subtitle).toBe("TAQUIPE • Recôncavo");
    expect(layout.stats).toEqual([
      { label: "Profundidade (m)", value: "1184" },
      { label: "Lâmina d'água (m)", value: "—" },
      { label: "Categoria", value: "desenvolvimento" },
      { label: "Ambiente", value: "—" },
    ]);
    // O card abre com o campo e a titularidade; o resto vem depois
    expect(layout.details.map((a) => a.chave)).toEqual(["campo_nome", "titularidade", "cadastro"]);
  });

  it("camada sem perfil usa o tipo no selo e manda tudo para o card", () => {
    const layout = featureLayout({ ...PIPE, atributos: [attr("FLUIDO", "Fluido", "Gás")] });
    expect(layout.badge).toBe("Duto • ANP / GeoMaps");
    expect(layout.stats).toEqual([]);
    expect(layout.subtitle).toBe("");
    expect(layout.details).toHaveLength(1);
  });
});

describe("assistantQuestion", () => {
  it("cita o poço, o campo e a bacia", () => {
    const question = assistantQuestion(WELL);
    expect(question).toContain("poço 7-TQ-6-BA");
    expect(question).toContain("campo TAQUIPE, bacia Recôncavo");
  });

  it("pergunta sobre o campo da ANP", () => {
    expect(assistantQuestion(FIELD)).toContain("campo TAQUIPE (bacia Recôncavo)");
  });
});

describe("featureActions", () => {
  const basin = (title: string) => title.replace("Bacia do ", "");

  it("poço: ver o campo (menos quando a ANP não sabe o campo)", () => {
    expect(featureActions(WELL, basin).map((a) => a.action)).toEqual([{ type: "campo", nome: "TAQUIPE" }]);
    const outside = { ...WELL, atributos: [attr("campo_nome", "Campo", "Desconhecido")] };
    expect(featureActions(outside, basin)).toEqual([]);
  });

  it("campo: poços do campo; bacia: campos e blocos da bacia; outros: nada", () => {
    expect(featureActions(FIELD, basin)[0]!.action).toEqual({ type: "pocos-do-campo", nome: FIELD.titulo });
    expect(featureActions(BASIN, basin).map((a) => a.action)).toEqual([
      { type: "campos-da-bacia", bacia: "Recôncavo" },
      { type: "blocos-da-bacia", bacia: "Recôncavo" },
    ]);
    expect(featureActions(PIPE, basin)).toEqual([]);
  });
});
