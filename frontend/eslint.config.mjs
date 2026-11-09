/**
 * Regras de lint do front-end (ESLint flat config).
 *
 * Base: regras do Next.js (Core Web Vitals + TypeScript). Por cima, regras do projeto
 * que protegem a segurança e a CSP rígida:
 *   - nada de dangerouslySetInnerHTML nem innerHTML/outerHTML (o React já escapa tudo;
 *     HTML cru abriria porta para XSS);
 *   - nada da prop `style` (a CSP bloqueia estilo inline; use classes e variáveis CSS);
 *   - comparação estrita (===) sempre.
 */

import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      eqeqeq: ["error", "always"],
      "react/no-danger": "error",
      "react/forbid-dom-props": ["error", { forbid: ["style"] }],
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Use JSX (o React escapa o conteúdo) ou textContent." },
        { property: "outerHTML", message: "Use JSX (o React escapa o conteúdo)." },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "dist/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
