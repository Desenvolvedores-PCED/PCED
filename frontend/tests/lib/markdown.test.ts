/**
 * Testes do markdown do chat (src/lib/markdown.ts), inclusive tentativas de XSS.
 * O resultado é uma árvore de dados (nunca HTML): o React escapa todo texto ao desenhar.
 */

import { describe, expect, it } from "vitest";

import { citedNumbers, parseMarkdown } from "@/lib/markdown";

const text = (t: string) => ({ type: "text", text: t });

describe("parseMarkdown: formatação", () => {
  it("cria parágrafos e ignora linhas vazias", () => {
    expect(parseMarkdown("um\n\ndois")).toEqual([
      { type: "p", children: [text("um")] },
      { type: "p", children: [text("dois")] },
    ]);
  });

  it("aplica negrito e itálico", () => {
    expect(parseMarkdown("**Quiambina** tem BSW *alto*.")).toEqual([
      {
        type: "p",
        children: [
          { type: "strong", children: [text("Quiambina")] },
          text(" tem BSW "),
          { type: "em", children: [text("alto")] },
          text("."),
        ],
      },
    ]);
  });

  it("não confunde asterisco solto com itálico", () => {
    expect(parseMarkdown("2 * 3 = 6")).toEqual([{ type: "p", children: [text("2 * 3 = 6")] }]);
  });

  it("monta listas com marcadores e numeradas", () => {
    expect(parseMarkdown("- a\n* b\n• c")).toEqual([
      { type: "ul", items: [[text("a")], [text("b")], [text("c")]] },
    ]);
    expect(parseMarkdown("1. a\n2) b")).toEqual([{ type: "ol", items: [[text("a")], [text("b")]] }]);
    expect(parseMarkdown("- a\n1. b\ntexto").map((b) => b.type)).toEqual(["ul", "ol", "p"]);
  });

  it("transforma títulos em parágrafos", () => {
    expect(parseMarkdown("## Produção")).toEqual([{ type: "p", children: [text("Produção")] }]);
  });

  it("liga citações [n] às fontes e mantém [n] sem fonte como texto", () => {
    const sources = [
      { n: 1, titulo: "Campo de Quiambina", url: "/plataforma#mapa-bacia" },
      { n: 2, titulo: "Sem link" },
    ];
    expect(parseMarkdown("BSW [1] e [2], mas não [3].", sources)).toEqual([
      {
        type: "p",
        children: [
          text("BSW "),
          { type: "cite", n: "1", title: "Campo de Quiambina", href: "/plataforma#mapa-bacia" },
          text(" e "),
          { type: "cite", n: "2", title: "Sem link" },
          text(", mas não [3]."),
        ],
      },
    ]);
  });
});

describe("parseMarkdown: tentativas de XSS", () => {
  it("mantém tags HTML como texto (nunca vira elemento)", () => {
    const evil = '<img src=x onerror="alert(1)"> <script>alert(2)</script>';
    expect(parseMarkdown(evil)).toEqual([{ type: "p", children: [text(evil)] }]);
  });

  it("não cria link javascript: a partir da URL da fonte", () => {
    const blocks = parseMarkdown("[1]", [{ n: 1, titulo: "x", url: "javascript:alert(1)" }]);
    expect(blocks).toEqual([{ type: "p", children: [{ type: "cite", n: "1", title: "x" }] }]);
  });
});

describe("citedNumbers", () => {
  it("lista os números citados", () => {
    expect([...citedNumbers("a [1] b [3] c [1]")]).toEqual(["1", "3"]);
  });
});
