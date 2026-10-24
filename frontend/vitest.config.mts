/**
 * Testes unitários e de componentes (Vitest + Testing Library).
 *
 * O domínio (cálculos puros) roda em qualquer ambiente; os componentes React usam jsdom.
 * Os testes de ponta a ponta no navegador real ficam em e2e/ (Playwright).
 */

import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" quebra fora do Next de propósito; nos testes vira um módulo vazio
      "server-only": fileURLToPath(new URL("./tests/support/empty.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.{ts,tsx}"],
    setupFiles: ["tests/support/setup.ts"],
  },
});
