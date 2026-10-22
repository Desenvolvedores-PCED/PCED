/**
 * Cabeçalho da landing: ganha fundo sólido (classe .is-scrolled) quando a
 * página sai do topo, para continuar legível sobre o conteúdo.
 */

import { Component } from "../../core/Component.js";

export class HeaderScrollState extends Component {
  /** @param {Element | null} header Elemento .landing-header. */
  constructor(header) {
    super(header);
  }

  onMount() {
    this.listen(window, "scroll", () => this.update(), { passive: true });
    this.update();
  }

  /** Aplica ou remove .is-scrolled conforme a rolagem. */
  update() {
    this.root.classList.toggle("is-scrolled", window.scrollY > 24);
  }
}
