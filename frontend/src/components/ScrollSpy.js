/**
 * Destaca no cabeçalho a aba da seção que está visível na tela.
 *
 * Regra: fica ativa a última seção cujo topo já passou de 40% da altura da
 * tela; no fim da página, a última seção (às vezes curta demais para chegar a
 * essa linha). Antes da primeira seção (ex.: carrossel da landing), nenhuma.
 */

import { Component } from "../core/Component.js";

export class ScrollSpy extends Component {
  /**
   * @param {ParentNode} [scope=document] Onde estão os links .primary-nav-link.
   */
  constructor(scope = document) {
    super(scope instanceof Document ? scope.documentElement : scope);
    this.frame = 0;
  }

  onMount() {
    this.links = this.findAll(".primary-nav-link[href^='#']");
    this.sections = this.links
      .map((link) => document.querySelector(link.getAttribute("href")))
      .filter(Boolean);

    this.listen(
      window,
      "scroll",
      () => {
        if (!this.frame) this.frame = requestAnimationFrame(() => this.update());
      },
      { passive: true },
    );
    this.listen(window, "resize", () => this.update());
    this.update();
  }

  onUnmount() {
    cancelAnimationFrame(this.frame);
  }

  /** Recalcula qual seção está visível. */
  update() {
    this.frame = 0;
    const line = window.innerHeight * 0.4;
    let current = null;
    this.sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= line) current = section.id;
    });
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom && this.sections.length) current = this.sections[this.sections.length - 1].id;
    this.setActive(current);
  }

  /**
   * Marca a aba de uma seção como ativa (aria-current="location").
   * @param {string | null} id
   */
  setActive(id) {
    this.links.forEach((link) => {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }
}
