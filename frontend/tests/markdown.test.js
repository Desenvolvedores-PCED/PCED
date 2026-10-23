/**
 * Testes do renderizador de markdown do chat do assistente
 * (src/components/assistant/markdown.js), incluindo tentativas de XSS.
 */

import { describe, expect, it } from "vitest";
import { citedNumbers, renderMarkdown } from "../src/components/assistant/markdown.js";
import { SafeHtml } from "../src/core/html.js";

const render = (text, sources) => String(renderMarkdown(text, sources));

describe("renderMarkdown: formatação", () => {
  it("devolve SafeHtml", () => {
    expect(renderMarkdown("oi")).toBeInstanceOf(SafeHtml);
  });

  it("cria parágrafos e ignora linhas vazias", () => {
    expect(render("um\n\ndois")).toBe("<p>um</p><p>dois</p>");
  });

  it("aplica negrito e itálico", () => {
    expect(render("**Quiambina** tem BSW *alto*.")).toBe(
      "<p><strong>Quiambina</strong> tem BSW <em>alto</em>.</p>",
    );
  });

  it("não confunde asterisco solto com itálico", () => {
    expect(render("2 * 3 = 6")).toBe("<p>2 * 3 = 6</p>");
  });

  it("monta listas com marcadores e numeradas", () => {
    expect(render("- a\n* b\n• c")).toBe("<ul><li>a</li><li>b</li><li>c</li></ul>");
    expect(render("1. a\n2) b")).toBe("<ol><li>a</li><li>b</li></ol>");
    expect(render("- a\n1. b\ntexto")).toBe("<ul><li>a</li></ul><ol><li>b</li></ol><p>texto</p>");
  });

  it("transforma títulos em parágrafos", () => {
    expect(render("## Produção")).toBe("<p>Produção</p>");
  });

  it("liga citações [n] às fontes", () => {
    const sources = [
      { n: 1, titulo: "Campo de Quiambina", url: "pced.html#mapa-bacia" },
      { n: 2, titulo: "Sem link" },
    ];
    expect(render("BSW [1] e [2], mas não [3].", sources)).toBe(
      '<p>BSW <a class="ai-cite" href="pced.html#mapa-bacia" title="Campo de Quiambina">1</a> e ' +
        '<span class="ai-cite" title="Sem link">2</span>, mas não [3].</p>',
    );
  });
});

describe("renderMarkdown: tentativas de XSS", () => {
  it("escapa tags HTML no texto da resposta", () => {
    const out = render('<img src=x onerror="alert(1)"> <script>alert(2)</script>');
    expect(out).not.toMatch(/<img|<script/i);
    expect(out).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("escapa HTML dentro de negrito, itálico e listas", () => {
    const out = render("**<svg onload=alert(1)>**\n- *<iframe src=javascript:alert(1)>*");
    expect(out).not.toMatch(/<svg|<iframe/i);
    expect(out).toContain("<strong>&lt;svg onload=alert(1)&gt;</strong>");
  });

  it("escapa o título da fonte no atributo title", () => {
    const out = render("[1]", [{ n: 1, titulo: '"><img src=x onerror=alert(1)>' }]);
    expect(out).toBe(
      '<p><span class="ai-cite" title="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;">1</span></p>',
    );
  });

  it("não cria link javascript: a partir da URL da fonte", () => {
    const out = render("[1]", [{ n: 1, titulo: "x", url: "javascript:alert(1)" }]);
    expect(out).not.toContain("javascript:");
    expect(out).toBe('<p><span class="ai-cite" title="x">1</span></p>');
  });

  it("escapa aspas na URL da fonte", () => {
    const out = render("[1]", [{ n: 1, titulo: "x", url: 'https://a.b/" onmouseover="alert(1)' }]);
    expect(out).toContain('href="https://a.b/&quot; onmouseover=&quot;alert(1)"');
  });
});

describe("citedNumbers", () => {
  it("lista os números citados", () => {
    expect([...citedNumbers("a [1] b [3] c [1]")]).toEqual(["1", "3"]);
  });
});
