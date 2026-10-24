/**
 * Testes do template html`` (usado no relatório) e dos validadores de URL e cor
 * (src/lib/security/html.ts).
 */

import { describe, expect, it } from "vitest";

import { SafeHtml, escapeHtml, html, isExternalUrl, raw, safeCssColor, safeUrl } from "@/lib/security/html";

describe("escapeHtml", () => {
  it("escapa os caracteres especiais de HTML", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&\``)).toBe(
      "&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&#96;",
    );
  });

  it("converte null e undefined em texto vazio e números em texto", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(42)).toBe("42");
  });
});

describe("html``", () => {
  it("escapa todas as interpolações por padrão", () => {
    const nome = '<img src=x onerror="alert(1)">';
    const out = html`<h4>${nome}</h4>`;
    expect(out).toBeInstanceOf(SafeHtml);
    expect(String(out)).toBe("<h4>&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</h4>");
  });

  it("impede sair de um atributo entre aspas", () => {
    const id = '" onmouseover="alert(1)';
    expect(String(html`<div data-id="${id}"></div>`)).toBe(
      '<div data-id="&quot; onmouseover=&quot;alert(1)"></div>',
    );
  });

  it("não escapa de novo um html`` aninhado (composição)", () => {
    const item = html`<li>${"<b>"}</li>`;
    expect(String(html`<ul>${item}</ul>`)).toBe("<ul><li>&lt;b&gt;</li></ul>");
  });

  it("concatena listas escapando cada item", () => {
    const itens = ["a", "<b>", html`<i>c</i>`];
    expect(String(html`${itens}`)).toBe("a&lt;b&gt;<i>c</i>");
  });

  it("ignora null, undefined e false (renderização condicional)", () => {
    expect(String(html`[${null}${undefined}${false}${0}]`)).toBe("[0]");
  });

  it("raw() mantém HTML confiável sem escape", () => {
    expect(String(html`${raw("<svg></svg>")}`)).toBe("<svg></svg>");
  });

  it("SafeHtml não pode ser alterado depois de criado", () => {
    const safe = html`ok`;
    expect(() => {
      (safe as { value: string }).value = "<script>";
    }).toThrow();
  });
});

describe("safeUrl", () => {
  it("aceita http, https, mailto e caminhos relativos", () => {
    expect(safeUrl("https://ufba.br/x")).toBe("https://ufba.br/x");
    expect(safeUrl("http://a.b")).toBe("http://a.b");
    expect(safeUrl("mailto:a@b.c")).toBe("mailto:a@b.c");
    expect(safeUrl("/plataforma#mapa-bacia")).toBe("/plataforma#mapa-bacia");
    expect(safeUrl("/docs/termo.pdf")).toBe("/docs/termo.pdf");
  });

  it("recusa javascript:, data: e variações disfarçadas", () => {
    expect(safeUrl("javascript:alert(1)")).toBe("#");
    expect(safeUrl("JavaScript:alert(1)")).toBe("#");
    expect(safeUrl(" java\tscript:alert(1)")).toBe("#");
    expect(safeUrl("data:text/html,<script>alert(1)</script>", "")).toBe("");
    expect(safeUrl("vbscript:msgbox")).toBe("#");
  });

  it("usa o valor padrão para vazio", () => {
    expect(safeUrl("")).toBe("#");
    expect(safeUrl(null, "")).toBe("");
  });

  it("identifica endereços externos", () => {
    expect(isExternalUrl("https://anp.gov.br")).toBe(true);
    expect(isExternalUrl("/plataforma")).toBe(false);
  });
});

describe("safeCssColor", () => {
  it("aceita hexadecimal, rgb/hsl e variáveis do tema", () => {
    expect(safeCssColor("#10b981", "x")).toBe("#10b981");
    expect(safeCssColor("rgba(16, 185, 129, 0.25)", "x")).toBe("rgba(16, 185, 129, 0.25)");
    expect(safeCssColor("hsl(120 50% 50%)", "x")).toBe("hsl(120 50% 50%)");
    expect(safeCssColor("var(--color-emerald)", "x")).toBe("var(--color-emerald)");
  });

  it("recusa qualquer outra coisa", () => {
    expect(safeCssColor("red;background:url(javascript:alert(1))", "x")).toBe("x");
    expect(safeCssColor("url(x)", "x")).toBe("x");
    expect(safeCssColor("var(--a), url(x)", "x")).toBe("x");
    expect(safeCssColor(undefined, "x")).toBe("x");
  });
});
