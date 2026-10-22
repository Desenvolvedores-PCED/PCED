/**
 * Switch de modo claro/escuro do cabeçalho (botões com [data-theme-toggle]).
 *
 * Só cuida da interface: o estado e a persistência ficam no ThemeStore.
 */

import { Component } from "../core/Component.js";

export class ThemeSwitch extends Component {
  /**
   * @param {import("../services/ThemeStore.js").ThemeStore} store
   * @param {ParentNode} [scope=document] Onde procurar os botões.
   */
  constructor(store, scope = document) {
    super(scope instanceof Document ? scope.documentElement : scope);
    this.store = store;
  }

  onMount() {
    this.buttons = this.findAll("[data-theme-toggle]");
    this.buttons.forEach((btn) => this.listen(btn, "click", () => this.store.toggle()));
    // Sincroniza a cor da barra do navegador (meta theme-color) com o tema inicial
    this.store.apply(this.store.current);
    this.track(this.store.subscribe((theme) => this.render(theme)));
  }

  /**
   * Atualiza estado ARIA e dica dos botões.
   * @param {"light" | "dark"} theme
   */
  render(theme) {
    const isDark = theme === "dark";
    this.buttons.forEach((btn) => {
      btn.setAttribute("aria-checked", String(isDark));
      btn.title = isDark ? "Mudar para o modo claro" : "Mudar para o modo escuro";
    });
  }
}
