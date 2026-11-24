/**
 * Conteúdo das seções da janela do mapa: determinismo, prioridade seed > ANP > mock, selos,
 * faixas plausíveis, itens de gás, títulos por tipo e nada de nomes de pessoas reais.
 */

import type { AnpAttribute, AnpFeature } from "@/domain/map/anpLayers";
import {
  academicTitle,
  buildItemContent,
  hashString,
  isGasItem,
  type ItemContent,
  operatorsTitle,
  provenanceOf,
  seededRandom,
} from "@/domain/map/mockContent";

import { makeField } from "../support/fixtures";

const attr = (chave: string, valor: string) => ({ chave, rotulo: chave, valor });

function field(titulo: string, extra: AnpAttribute[] = []): AnpFeature {
  return {
    camada: "campos",
    tipo: "Campo de produção",
    titulo,
    atributos: [attr("OPERADOR_C", "Operadora ANP S.A."), attr("NOM_BACIA", "Recôncavo"), ...extra],
  };
}

const WELL: AnpFeature = {
  camada: "pocos",
  tipo: "Poço",
  titulo: "7-CD-100-BA",
  atributos: [attr("campo_nome", "CANDEIAS"), attr("profundidade", "1184"), attr("titularidade", "Público")],
};

const BASIN: AnpFeature = {
  camada: "bacias",
  tipo: "Bacia sedimentar",
  titulo: "Bacia do Recôncavo – Terra",
  atributos: [],
};

const SEED = makeField({
  id: "candeias",
  nome: "Campo de Candeias",
  operador: "Operador do Seed",
  anpData: {
    producaoOleoBblDia: 850,
    producaoGasMilM3Dia: 42.5,
    pocosAtivos: 120,
    bswMedio: 88,
    grauApi: 36,
    profundidadeMediaM: 1500,
    historicoProducao12m: [900, 880, 870, 860, 850],
  },
  logistica: {
    escoamento: "Oleoduto real",
    instalacoes: "Estação real",
    equipeLocal: "Equipe real",
    pesquisaInstituicoes: ["UFBA"],
  },
  academicPapers: [
    {
      titulo: "Paper real",
      tipo: "Artigo",
      autor: "Autor do seed",
      ano: 2020,
      instituicao: "UFBA",
      resumo: "R",
      link: "",
    },
  ],
  midia: {
    entrevistaExpert: {
      entrevistado: "Entrevistado do seed",
      cargo: "c",
      tema: "Tema real",
      duracao: "10:00",
      trechoTranscricao: "Trecho real",
    },
    depoimentoTrabalhador: {
      autor: "Depoente do seed",
      tempoAtuacao: "20 anos",
      depoimento: "Depoimento real",
    },
  },
});

const number = (text: string) => Number(text.replace(/[^\d,-]/g, "").replace(",", "."));
const stat = (content: ItemContent, label: string) =>
  content.production.stats.find((s) => s.label === label)!.value;

describe("gerador pseudoaleatório", () => {
  it("é determinístico e varia com a semente", () => {
    const a = seededRandom(hashString("campos|X"));
    const b = seededRandom(hashString("campos|X"));
    const c = seededRandom(hashString("campos|Y"));
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect([c(), c(), c()]).not.toEqual(seqA);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe("buildItemContent", () => {
  it("o mesmo item gera sempre o mesmo conteúdo; itens diferentes, conteúdos diferentes", () => {
    expect(buildItemContent(field("SAUÍPE"), null)).toEqual(buildItemContent(field("SAUÍPE"), null));
    expect(buildItemContent(field("SAUÍPE"), null)).not.toEqual(buildItemContent(field("TIRIBA"), null));
  });

  it("campo com seed: tudo real, sem selo de ilustrativo e com fonte do acervo PCED", () => {
    const content = buildItemContent(field("CANDEIAS"), { field: SEED, via: "campo" });
    expect(stat(content, "Óleo (bbl/dia)")).toEqual({ text: "850", origin: "seed" });
    expect(stat(content, "Gás (mil m³/d)").text).toBe("42,5");
    expect(stat(content, "Profundidade Média").text).toBe("1.500 m");
    expect(content.production.history).toEqual([900, 880, 870, 860, 850]);
    expect(content.production.provenance).toBeNull();
    expect(content.production.source).toBe("Fonte: acervo PCED");
    // Prioridade seed > ANP: o operador do seed vence o OPERADOR_C
    expect(content.operators.operator).toEqual({ text: "Operador do Seed", origin: "seed" });
    expect(content.operators.provenance).toBeNull();
    expect(content.academic.papers.map((p) => p.titulo)).toEqual(["Paper real"]);
    expect(content.academic.provenance).toBeNull();
    expect(content.interviews.interview?.entrevistado).toBe("Entrevistado do seed");
    expect(content.interviews.provenance).toBeNull();
  });

  it("seed incompleto: mistura real e mock (parcialmente ilustrativo)", () => {
    const partial = makeField({ id: "x", nome: "X", anpData: { producaoOleoBblDia: 10 } });
    const content = buildItemContent(field("X"), { field: partial, via: "campo" });
    expect(content.production.provenance).toBe("parcial");
    expect(content.production.source).toBe("Fonte: acervo PCED");
  });

  it("campo sem seed: atributo da ANP antes do mock e selos corretos", () => {
    const content = buildItemContent(field("SAUÍPE"), null);
    expect(content.production.provenance).toBe("ilustrativo");
    expect(content.production.source).toBeNull();
    expect(content.operators.operator).toEqual({ text: "Operadora ANP S.A.", origin: "anp" });
    expect(content.operators.provenance).toBe("parcial");
    expect(content.academic.provenance).toBe("ilustrativo");
    expect(content.interviews.provenance).toBe("ilustrativo");
    expect(content.academic.papers.length).toBeGreaterThanOrEqual(1);
    expect(content.academic.papers.length).toBeLessThanOrEqual(3);
  });

  it("valores do mock dentro das faixas do Recôncavo", () => {
    for (const name of ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]) {
      const content = buildItemContent(field(name), null);
      const oil = number(stat(content, "Óleo (bbl/dia)").text);
      expect(oil).toBeGreaterThanOrEqual(20);
      expect(oil).toBeLessThanOrEqual(2500);
      const bsw = number(stat(content, "BSW Médio (Água)").text);
      expect(bsw).toBeGreaterThanOrEqual(60);
      expect(bsw).toBeLessThanOrEqual(95);
      const api = number(stat(content, "Grau API").text);
      expect(api).toBeGreaterThanOrEqual(30);
      expect(api).toBeLessThanOrEqual(40);
      const depth = number(stat(content, "Profundidade Média").text.replace(".", ""));
      expect(depth).toBeGreaterThanOrEqual(500);
      expect(depth).toBeLessThanOrEqual(3000);
      expect(content.production.history).toHaveLength(12);
      // Tendência suave: nenhum mês varia mais de 10% em relação ao anterior
      const h = content.production.history;
      for (let i = 1; i < h.length; i++) expect(Math.abs(h[i]! / h[i - 1]! - 1)).toBeLessThan(0.1);
      for (const paper of content.academic.papers) {
        expect(["Artigo", "TCC", "Dissertação"]).toContain(paper.tipo);
        expect(["UFBA", "UFRB", "SENAI CIMATEC", "IFBA"]).toContain(paper.instituicao);
      }
    }
  });

  it("item de gás tem mais gás que óleo", () => {
    const gas = field("CAMAÇARI", [attr("FLUIDO_PRI", "GÁS")]);
    expect(isGasItem(gas)).toBe(true);
    expect(isGasItem(field("X", [attr("FLUIDO_PRI", "ÓLEO")]))).toBe(false);
    const content = buildItemContent(gas, null);
    expect(number(stat(content, "Gás (mil m³/d)").text.replace(".", ""))).toBeGreaterThan(
      number(stat(content, "Óleo (bbl/dia)").text.replace(".", "")),
    );
  });

  it("poço: painel do poço (profundidade real, situação) e seções 2 e 3 do campo", () => {
    const content = buildItemContent(WELL, { field: SEED, via: "poco" });
    expect(stat(content, "Profundidade")).toEqual({ text: "1.184 m", origin: "anp" });
    const decimal = buildItemContent({ ...WELL, atributos: [attr("profundidade", "2781.9")] }, null);
    expect(stat(decimal, "Profundidade").text).toBe("2.781,9 m");
    expect(content.production.stats.map((s) => s.label)).toContain("Situação");
    expect(content.production.stats.map((s) => s.label)).not.toContain("Poços Ativos");
    // Os números do campo não entram no painel do poço
    expect(stat(content, "Óleo do poço (bbl/dia)").origin).toBe("mock");
    expect(content.production.provenance).toBe("parcial");
    expect(content.operators.subtitle).toBe("Dados do Campo CANDEIAS");
    expect(content.operators.flow.text).toBe("Oleoduto real");
    expect(content.academic.subtitle).toBe("Dados do Campo CANDEIAS");
    expect(content.academic.title).toBe("Acervo Científico & Produção Acadêmica do Poço (1)");
  });

  it("títulos adaptados ao tipo do item", () => {
    expect(operatorsTitle("campos")).toBe("Quem Opera e Trabalha no Campo");
    expect(operatorsTitle("bacias")).toBe("Quem Opera e Trabalha na Bacia");
    expect(operatorsTitle("sismica3d")).toBe("Quem Opera e Trabalha no Levantamento");
    expect(operatorsTitle("instalacoes")).toBe("Quem Opera e Trabalha na Instalação");
    expect(academicTitle("dutos", 2)).toBe("Acervo Científico & Produção Acadêmica do Duto (2)");
    expect(academicTitle("blocos", 1)).toBe("Acervo Científico & Produção Acadêmica do Bloco (1)");
    const basin = buildItemContent(BASIN, null);
    expect(basin.operators.title).toBe("Quem Opera e Trabalha na Bacia");
    expect([basin.production, basin.academic, basin.interviews].map((s) => s.provenance)).toEqual([
      "ilustrativo",
      "ilustrativo",
      "ilustrativo",
    ]);
  });

  it("mock sem nomes de pessoas: só papéis genéricos", () => {
    const roles = /^(Engenheir[oa]|Geólog[oa]|Pesquisador|Técnic[oa]|Operador[a]?|Supervisor)/;
    for (const item of [field("A"), field("B"), WELL, BASIN]) {
      const { academic, interviews } = buildItemContent(item, null);
      for (const paper of academic.papers) expect(paper.autor).toMatch(/^Pesquisador\(a\) – /);
      expect(interviews.interview!.entrevistado).toMatch(roles);
      expect(interviews.testimonial!.autor).toMatch(roles);
      expect(interviews.testimonial!.tempoAtuacao).toMatch(/^\d+ anos de campo$/);
    }
  });

  it("provenanceOf", () => {
    expect(provenanceOf(["seed", "anp"])).toBeNull();
    expect(provenanceOf(["seed", "mock"])).toBe("parcial");
    expect(provenanceOf(["mock", "mock"])).toBe("ilustrativo");
  });
});
