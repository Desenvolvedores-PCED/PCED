"use client";

/**
 * Aplica propriedades CSS (em geral variáveis como --score) num elemento via CSSOM.
 *
 * Por que não a prop `style`: o React a envia como atributo style="..." no HTML do servidor,
 * e a CSP do site bloqueia estilo inline. Já a escrita pelo CSSOM (element.style.setProperty)
 * é permitida. Os valores que vêm da API devem ser validados antes (ex.: safeCssColor).
 */

import { type RefObject, useLayoutEffect } from "react";

export function useCssVars(
  ref: RefObject<HTMLElement | null>,
  vars: Record<string, string | null | undefined>,
) {
  // A chave serializada faz o efeito rodar só quando algum valor muda
  const key = JSON.stringify(vars);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const entries = Object.entries(JSON.parse(key) as Record<string, string | null>);
    entries.forEach(([name, value]) => {
      if (value === null || value === undefined) el.style.removeProperty(name);
      else el.style.setProperty(name, value);
    });
  }, [ref, key]);
}
