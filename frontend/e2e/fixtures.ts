/**
 * Fixture comum dos testes de ponta a ponta: junta os erros do console, as exceções da página
 * e as violações de CSP. Cada teste termina conferindo que a lista ficou vazia.
 */

import { test as base, expect } from "@playwright/test";

export const PAGES = ["/", "/plataforma", "/simulador"] as const;

export const test = base.extend<{ problems: string[] }>({
  problems: async ({ page }, provide) => {
    const problems: string[] = [];
    // Violação de CSP vira erro no console (o Chrome já registra, mas o evento traz o detalhe)
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        console.error(`CSP: ${event.violatedDirective} bloqueou ${event.blockedURI || "conteúdo inline"}`);
      });
    });
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await provide(problems);
  },
});

export { expect };
