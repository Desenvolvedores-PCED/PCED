/**
 * Fluxos das três páginas contra o Django com o conteúdo do seed: landing (tema, contadores,
 * menu no celular), plataforma (filtros, gaveta, screening, termo, cadastro RV, chat) e
 * simulador (ativo pela URL, cenários, canvas).
 *
 * O cadastro RV usa respostas simuladas da API (page.route) para não gravar no banco nem
 * esbarrar no limite de 5 cadastros por hora.
 */

import { expect, test } from "./fixtures";

test.describe("landing", () => {
  test("mostra o conteúdo do servidor e os contadores", async ({ page, problems }) => {
    await page.goto("/");
    await expect(page.locator(".team-card").first()).toBeVisible();
    await page.locator(".stats-band").scrollIntoViewIfNeeded();
    await expect(page.locator(".stat-number").first()).not.toHaveText("—");
    expect(problems).toEqual([]);
  });

  test("o tema escolhido vale para a próxima página (cookie lido pelo servidor)", async ({ page }) => {
    await page.goto("/");
    const before = await page.locator("html").getAttribute("data-theme");
    await page.locator(".theme-switch").first().click();
    const after = before === "dark" ? "light" : "dark";
    await expect(page.locator("html")).toHaveAttribute("data-theme", after);

    await page.goto("/plataforma");
    await expect(page.locator("html")).toHaveAttribute("data-theme", after);
  });

  test("menu do celular abre e fecha com Escape", async ({ page, isMobile }) => {
    test.skip(!isMobile, "só no celular");
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Abrir menu" });
    await toggle.click();
    await expect(page.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Abrir menu" })).toHaveAttribute("aria-expanded", "false");
  });
});

test.describe("plataforma", () => {
  test.beforeEach(async ({ page }) => {
    page.on("dialog", (dialog) => void dialog.accept());
    await page.goto("/plataforma");
  });

  test("busca no mapa, filtro da modalidade e gaveta do campo", async ({ page, problems }) => {
    // Aba "Campos": filtros detalhados da modalidade e contador de itens
    await page.getByRole("button", { name: /^Campos/ }).click();
    await expect(page.locator(".counter-badge")).toHaveText(/\d+ itens/);

    // Busca um campo da base da ANP e destaca o resultado no mapa
    await page.getByRole("combobox", { name: "Buscar nas camadas da ANP" }).fill("Araçás");
    const result = page.getByRole("option", { name: /^ARAÇÁS / }).first();
    await expect(result).toBeVisible();
    await result.click();
    await expect(page.locator(".map-toolbar-highlight")).toContainText("ARAÇÁS");

    // "Ver dados" abre a gaveta com a produção do campo
    await page.getByRole("button", { name: "Ver dados" }).click();
    const drawer = page.locator("dialog.field-drawer-overlay");
    await expect(drawer).toBeVisible();
    await expect(drawer.locator(".production-bar").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    expect(problems).toEqual([]);
  });

  test("screening elimina tecnologias pelo Go/No-Go", async ({ page }) => {
    const select = page.getByLabel(/Campo Avaliado/);
    await select.scrollIntoViewIfNeeded();
    // Procura um campo em que alguma tecnologia é eliminada (o seed tem vários)
    const values = await select
      .locator("option")
      .evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
    let eliminated = 0;
    for (const value of values) {
      await select.selectOption(value);
      eliminated = await page.locator(".screening-card.is-eliminated").count();
      if (eliminated) break;
    }
    expect(eliminated).toBeGreaterThan(0);
    await expect(page.locator(".screening-card.is-eliminated .screening-elimination").first()).toBeVisible();
  });

  test("relatório do screening abre em nova janela, com estilo e conteúdo escapado", async ({ page }) => {
    const fieldName = await page.getByLabel(/Campo Avaliado/).evaluate((select: HTMLSelectElement) => {
      const text = select.selectedOptions[0]?.textContent ?? "";
      return text.slice(0, text.indexOf(" (")).trim();
    });
    const technologies = await page.locator(".screening-card").count();

    const popup = page.waitForEvent("popup");
    await page.getByRole("button", { name: "Emitir Relatório Técnico Preliminar" }).click();
    const report = await popup;
    await report.waitForLoadState();

    await expect(report).toHaveTitle(/Relatório Preliminar de Screening/);
    await expect(report.locator(".header")).toContainText(`Ativo Avaliado: ${fieldName}`);
    await expect(report.locator("tbody tr")).toHaveCount(technologies);
    await expect(report.locator("ol li").first()).toBeVisible(); // referências do método

    // O CSS do relatório carrega (a janela herda a CSP do site)
    await expect
      .poll(() =>
        report.evaluate(() =>
          [...document.styleSheets].some(
            (s) => s.href?.endsWith("/screening-report.css") && s.cssRules.length > 0,
          ),
        ),
      )
      .toBe(true);
    // O relatório não tem imagens nem scripts: se aparecer algum, é HTML vindo dos dados
    await expect(report.locator("img, script, iframe, [onerror], [onload]")).toHaveCount(0);
  });

  test("termo jurídico abre como diálogo e fecha", async ({ page }) => {
    await page.getByRole("button", { name: "Isenção Técnica de Dados" }).click();
    const dialog = page.getByRole("dialog", { name: /Instrumento Jurídico/ });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".legal-article-num").first()).toBeVisible();
    await dialog.getByRole("button", { name: /Compreendi/ }).click();
    await expect(dialog).toBeHidden();
  });

  test("cadastro: sucesso mostra o nome; limite (429) mostra o erro no formulário", async ({ page }) => {
    let status = 429;
    await page.route("**/api/conta/cadastro/", (route) =>
      route.fulfill(
        status === 429
          ? { status, json: { error: "Você atingiu o limite de cadastros. Tente mais tarde." } }
          : {
              status,
              json: {
                conta: {
                  nome: "Maria Teste",
                  email: "maria@example.com",
                  perfil: "Estudante",
                  categoria: "estudante",
                  tipoConta: "individual",
                  instituicao: "UFBA",
                },
              },
            },
      ),
    );

    await page.getByRole("button", { name: "Cadastrar-se para Acesso RV" }).click();
    const dialog = page.getByRole("dialog", { name: /Cadastro na Plataforma PCED/ });
    await dialog.getByLabel("Nome completo:", { exact: true }).fill("Maria Teste");
    await dialog.getByLabel("E-mail:", { exact: true }).fill("maria@example.com");
    await dialog.getByLabel("Tipo de perfil:", { exact: true }).selectOption("estudante");
    await dialog.getByLabel(/Instituição, universidade ou empresa/).fill("UFBA");
    await dialog.getByLabel("Senha:", { exact: true }).fill("trilha-reconcavo-2026");
    await dialog.getByLabel("Confirmar senha:", { exact: true }).fill("trilha-reconcavo-2026");
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Concluir cadastro" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(/limite de cadastros/);

    status = 201;
    await dialog.getByRole("button", { name: "Concluir cadastro" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator(".btn-auth-header .auth-label")).toHaveText("Maria");
  });

  test("assistente responde (IA ou trechos da base) em streaming", async ({ page }) => {
    await page.getByRole("button", { name: "Assistente IA" }).click();
    await page.getByRole("button", { name: "Como funciona o bombeio mecânico?" }).click();
    const answer = page.locator("#aiChatDrawer .ai-msg-bot").nth(-1);
    await expect(answer.locator(".ai-typing")).toHaveCount(0, { timeout: 30_000 });
    await expect(answer).not.toHaveClass(/ai-msg-error/);
    await expect(answer).not.toBeEmpty();
  });
});

test.describe("simulador", () => {
  test("abre no ativo da URL e troca de cenário", async ({ page, problems }) => {
    await page.goto("/simulador?campo=mamoeiro");
    await expect(page.locator(".sim-asset-title")).toHaveText(/Estação de Gás Natural/);
    await expect(page.locator(".hud-metric-val").first()).toHaveText(/PSI$/);
    await expect(page.locator(".sim-game-frame")).toHaveAttribute(
      "src",
      /84557ca0-28a0-4003-8cc1-89d971a633c8/,
    );

    await page.getByLabel("Campo base simulado").selectOption("quiambina");
    await expect(page.locator(".hud-metric-val").first()).toHaveText(/lbs$/);
    await expect(page.locator(".sim-game-frame")).toHaveAttribute(
      "src",
      /25118827-ebd9-4f85-a701-2615ad9b2d48/,
    );
    await page.getByRole("button", { name: "Cenário: Haste Partida" }).click();
    await expect(page.locator(".hud-metric-val").first()).toHaveText("2200 lbs");

    // A carta dinamométrica é desenhada ao vivo
    await expect
      .poll(() =>
        page.locator(".dynamometer-canvas").evaluate((canvas: HTMLCanvasElement) => {
          const data = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
          return data.some((value, i) => i % 4 === 3 && value > 0);
        }),
      )
      .toBe(true);
    expect(problems).toEqual([]);
  });
});
