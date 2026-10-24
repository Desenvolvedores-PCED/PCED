/**
 * Segurança das páginas: CSP com nonce (novo a cada requisição), cabeçalhos, nenhum script sem
 * nonce nem estilo inline no HTML, nenhuma violação de CSP ou erro no console, e os endereços
 * antigos redirecionando.
 */

import { PAGES, expect, test } from "./fixtures";

/** Diretiva da CSP (ex.: "script-src"), ou "" se não existir. */
function directive(csp: string, name: string): string {
  return (
    csp
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name} `)) ?? ""
  );
}

for (const path of PAGES) {
  test(`${path}: cabeçalhos de segurança e CSP com nonce`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const headers = response.headers();
    const csp = headers["content-security-policy"] ?? "";

    const scriptSrc = directive(csp, "script-src");
    expect(scriptSrc).toMatch(/'nonce-[A-Za-z0-9+/=]{16,}'/);
    expect(scriptSrc).toContain("'strict-dynamic'");
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
    expect(directive(csp, "style-src")).not.toContain("'unsafe-inline'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");

    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test(`${path}: todo script tem o nonce e não há estilo inline no HTML`, async ({ request }) => {
    const response = await request.get(path);
    const nonce = /'nonce-([^']+)'/.exec(response.headers()["content-security-policy"] ?? "")?.[1];
    const html = await response.text();

    const scripts = html.match(/<script\b[^>]*>/g) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    for (const tag of scripts) expect(tag).toContain(`nonce="${nonce}"`);
    expect(html).not.toMatch(/\sstyle="/);
  });

  test(`${path}: abre sem erros nem violações de CSP`, async ({ page, problems }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(problems).toEqual([]);
  });
}

test("o nonce muda a cada requisição", async ({ request }) => {
  const nonceOf = async () =>
    /'nonce-([^']+)'/.exec((await request.get("/")).headers()["content-security-policy"] ?? "")?.[1];
  const [first, second] = [await nonceOf(), await nonceOf()];
  expect(first).toBeTruthy();
  expect(first).not.toBe(second);
});

test("endereços antigos redirecionam (preservando ?campo=)", async ({ request }) => {
  const cases = [
    ["/index.html", "/"],
    ["/pced.html", "/plataforma"],
    ["/rv.html?campo=mamoeiro", "/simulador?campo=mamoeiro"],
  ] as const;
  for (const [from, to] of cases) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers()["location"]).toBe(to);
  }
});

test("a API é repassada ao Django na mesma origem (com a barra final)", async ({ request }) => {
  const response = await request.get("/api/assistente/config/", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(await response.json()).toHaveProperty("iaAtiva");
});

test("rota inexistente mostra a página 404", async ({ page }) => {
  const response = await page.goto("/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
});
