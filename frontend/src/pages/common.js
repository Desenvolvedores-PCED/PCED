/**
 * Peças montadas em todas as páginas: tema, cabeçalho e o roteador de ações
 * (data-action). Cada página chama setupPage() e depois monta o que é seu.
 */

import { ActionRouter } from "../core/ActionRouter.js";
import { HeaderNav } from "../components/HeaderNav.js";
import { ThemeSwitch } from "../components/ThemeSwitch.js";
import { ThemeStore } from "../services/ThemeStore.js";

/**
 * @param {{ mobileQuery?: string }} [headerOptions] Repassado ao HeaderNav.
 * @returns {{ router: ActionRouter, theme: ThemeStore }}
 */
export function setupPage(headerOptions) {
  const theme = new ThemeStore();
  new ThemeSwitch(theme).mount();
  new HeaderNav(document.querySelector(".site-header"), headerOptions).mount();
  const router = new ActionRouter(document);
  return { router, theme };
}

/** Abas lado a lado; hambúrguer só no celular. */
export const MOBILE_HEADER = { mobileQuery: "(max-width: 768px)" };
