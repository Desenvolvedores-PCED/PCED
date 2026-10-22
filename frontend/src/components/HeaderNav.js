/**
 * Cabeçalho responsivo: decide se as abas cabem lado a lado ou se recolhem no
 * menu hambúrguer, e controla a abertura desse menu.
 *
 * Com mobileQuery, o menu só recolhe quando a media query casa (celulares);
 * nas demais larguras as abas ficam sempre lado a lado. Sem mobileQuery, o
 * menu recolhe sempre que o conteúdo não couber na largura do cabeçalho.
 */

import { Component } from "../core/Component.js";

export class HeaderNav extends Component {
  /**
   * @param {Element | null} header Elemento .site-header.
   * @param {{ mobileQuery?: string }} [options]
   */
  constructor(header, { mobileQuery } = {}) {
    super(header);
    this.mobileQuery = mobileQuery;
    this.frame = 0;
  }

  onMount() {
    this.inner = this.find(".header-inner");
    this.toggle = this.find(".nav-toggle");
    this.collapse = this.find(".header-collapse");
    if (!this.inner || !this.toggle || !this.collapse) return;

    if (this.mobileQuery) {
      const mq = window.matchMedia(this.mobileQuery);
      const applyQuery = () => {
        this.root.classList.toggle("nav-compact", mq.matches);
        if (!mq.matches) this.setOpen(false);
      };
      this.listen(mq, "change", applyQuery);
      applyQuery();
    } else {
      this.listen(window, "resize", () => {
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.fit());
      });
      this.fit();
      if (document.fonts) document.fonts.ready.then(() => this.mounted && this.fit());
    }

    this.listen(this.toggle, "click", () => this.setOpen(!this.root.classList.contains("nav-open")));

    // Fecha ao escolher um link ou ação do menu
    this.listen(this.collapse, "click", (e) => {
      if (e.target.closest("a, button")) this.setOpen(false);
    });
    this.listen(document, "keydown", (e) => {
      if (e.key === "Escape") this.setOpen(false);
    });
    this.listen(document, "click", (e) => {
      if (!this.root.contains(e.target)) this.setOpen(false);
    });
  }

  onUnmount() {
    cancelAnimationFrame(this.frame);
  }

  /**
   * Abre ou fecha o menu recolhido.
   * @param {boolean} open
   */
  setOpen(open) {
    this.root.classList.toggle("nav-open", open);
    this.toggle.setAttribute("aria-expanded", String(open));
    this.toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  }

  /** Mostra as abas completas se couberem; senão, recolhe no menu. */
  fit() {
    this.root.classList.remove("nav-compact");
    const overflows = this.inner.scrollWidth > this.inner.clientWidth + 1;
    if (!overflows) return this.setOpen(false);
    this.root.classList.add("nav-compact");
  }
}
