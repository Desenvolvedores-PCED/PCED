/**
 * Configuração do ESLint (formato "flat config").
 *
 * - Regras recomendadas do ESLint para o código do navegador (src/) e de Node
 *   (arquivos de configuração e testes).
 * - Regras extras de segurança: proíbem eval e afins, que permitiriam executar
 *   texto vindo de fora como código.
 * - eslint-config-prettier desliga as regras de estilo que o Prettier já cuida.
 */

import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default [
  { ignores: ["dist/", "node_modules/", "coverage/"] },

  js.configs.recommended,

  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser },
    },
  },

  {
    // Script clássico carregado no <head> antes do CSS (não é módulo)
    files: ["public/**/*.js"],
    languageOptions: {
      ecmaVersion: 2015,
      sourceType: "script",
      globals: { ...globals.browser },
    },
  },

  {
    files: ["*.config.js", "tests/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
    },
  },

  {
    rules: {
      // Segurança: nada de transformar texto em código
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      // Qualidade
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      "no-var": "error",
    },
  },

  {
    // Os testes usam "javascript:" de propósito, como tentativa de ataque
    files: ["tests/**/*.js"],
    rules: { "no-script-url": "off" },
  },

  {
    // O script clássico de tema precisa rodar em navegadores antigos (sem let/const)
    files: ["public/**/*.js"],
    rules: { "no-var": "off" },
  },

  prettier,
];
