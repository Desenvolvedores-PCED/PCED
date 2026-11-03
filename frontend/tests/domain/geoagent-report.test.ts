/**
 * Pareceres e relatório em PDF do Agente Geológico.
 */

import { buildGeoReport, reportFileName } from "@/domain/geoagent/GeoReport";
import { opinions, recommendations, verdictOf } from "@/domain/geoagent/opinions";

import { COMPLETE_ANALYSIS, META, PARTIAL_ANALYSIS as analysis } from "../support/geoagent";
import { assertValidXref } from "../support/pdf";

describe("pareceres", () => {
  it("classifica o veredito pela chance de passar", () => {
    expect(verdictOf(0.9)).toBe("favoravel");
    expect(verdictOf(0.6)).toBe("ressalvas");
    expect(verdictOf(0.3)).toBe("inconclusivo");
    expect(verdictOf(0.02)).toBe("desfavoravel");
  });

  it("dá um parecer por tecnologia e diz quando a eliminação vem de dado informado", () => {
    const ops = opinions(analysis);
    expect(ops).toHaveLength(6);
    const eor = ops.find((o) => o.outcome.tech.id === "eor_co2")!;
    expect(eor.veredito).toBe("desfavoravel");
    expect(eor.texto.join(" ")).toContain("Eliminada por dado informado (tipo de fluido)");
    expect(recommendations(analysis).length).toBeGreaterThanOrEqual(2);
  });

  it("com dados completos o parecer cita o resultado exato da planilha", () => {
    expect(opinions(COMPLETE_ANALYSIS)[0]!.texto[0]).toContain("Com todos os dados");
  });
});

describe("relatório em PDF", () => {
  it("gera um PDF válido com várias páginas e as seções", () => {
    const bytes = buildGeoReport({
      analysis,
      meta: META,
      caseLabel: "Sori · 1352,6-1364,0 m",
      caseSource: "Intervalo da planilha",
      generatedAt: new Date("2026-10-27T12:00:00Z"),
    });
    const pages = assertValidXref(bytes);
    expect(pages).toBeGreaterThanOrEqual(4);
    const text = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    for (const section of [
      "Pareceres por tecnologia",
      "Contexto da bacia",
      "scikit-learn",
      "Refer\\352ncias",
    ]) {
      expect(text).toContain(section);
    }
    expect(text).toContain(`de ${pages}) Tj`);
  });

  it("monta um nome de arquivo seguro", () => {
    expect(reportFileName("Sori · 1352,6-1364,0 m", new Date(2026, 9, 27))).toBe(
      "relatorio-agente-geologico-sori-1352-6-1364-0-m-2026-10-27.pdf",
    );
    expect(reportFileName("../<x>", new Date(2026, 0, 1))).toBe(
      "relatorio-agente-geologico-x-2026-01-01.pdf",
    );
  });
});
