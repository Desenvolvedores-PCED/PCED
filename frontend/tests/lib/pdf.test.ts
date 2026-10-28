/**
 * Gerador de PDF (src/lib/pdf): estrutura do arquivo, codificação WinAnsi, medida e quebra
 * de texto.
 */

import { PdfWriter, hex, toWinAnsi } from "@/lib/pdf/PdfWriter";

import { assertValidXref, decodePdf as decode } from "../support/pdf";

describe("PdfWriter", () => {
  it("gera um PDF com xref válida e uma página por addPage", () => {
    const pdf = new PdfWriter({ title: "Teste", createdAt: new Date("2026-01-02T03:04:05Z") });
    pdf.addPage();
    pdf.text(50, 50, "Olá, ação!", { bold: true });
    pdf.rect(10, 10, 100, 20, { fill: hex("#2a78d6") });
    pdf.addPage();
    pdf.circle(100, 100, 10, { stroke: [0, 0, 0] });
    pdf.polygon(
      [
        [0, 0],
        [10, 0],
        [5, 8],
      ],
      { fill: [1, 0, 0], stroke: [0, 0, 0], dash: [2, 2] },
    );
    pdf.line(0, 0, 50, 50, { stroke: [0, 0, 0] });
    const bytes = pdf.toBytes();
    expect(assertValidXref(bytes)).toBe(2);
    const text = decode(bytes);
    expect(text).toContain("/BaseFont /Helvetica-Bold");
    expect(text).toContain("(Ol\\341, a\\347\\343o!) Tj");
    expect(text).toContain("/CreationDate (D:20260102030405Z)");
  });

  it("escapa parênteses e barra e troca símbolos fora do WinAnsi", () => {
    const pdf = new PdfWriter({ title: "x" });
    pdf.text(0, 0, "a (b) \\ ≥ 10 ✓");
    expect(decode(pdf.toBytes())).toContain("(a \\(b\\) \\\\ >= 10 sim) Tj");
    expect(toWinAnsi("–")).toEqual([0x96]);
    expect(toWinAnsi("日")).toEqual([63]);
  });

  it("mede e quebra o texto pela largura da Helvetica", () => {
    const pdf = new PdfWriter({ title: "x" });
    expect(pdf.textWidth("ii", 10)).toBeCloseTo(4.44, 2);
    expect(pdf.textWidth("á", 10)).toBe(pdf.textWidth("a", 10));
    expect(pdf.textWidth("A", 10, true)).toBeGreaterThan(pdf.textWidth("A", 10) - 0.001);
    const lines = pdf.wrap("uma frase comprida que precisa quebrar em várias linhas", 80, 10);
    expect(lines.length).toBeGreaterThan(2);
    lines.forEach((l) => expect(pdf.textWidth(l, 10)).toBeLessThanOrEqual(80));
  });
});
