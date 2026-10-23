/**
 * Classe base dos modais e gavetas (overlay escuro + painel).
 *
 * Cuida do que todos têm em comum: abrir/fechar com uma classe CSS, fechar ao
 * clicar fora do painel, no botão de fechar ou com a tecla Escape, e abrir por
 * qualquer botão com data-action (via ActionRouter), em qualquer lugar da página.
 * As subclasses só preenchem o conteúdo (onOpen) e tratam suas próprias ações.
 */

import { Component } from "../../core/Component.js";

export class Modal extends Component {
  /**
   * @param {Element | null} overlay Elemento do overlay (.modal-overlay ou .field-drawer-overlay).
   * @param {{
   *   router?: import("../../core/ActionRouter.js").ActionRouter,
   *   openAction?: string,
   *   openClass?: string,
   *   closeSelector?: string,
   * }} [options]
   *   openAction: valor de data-action que abre este modal;
   *   openClass: classe que deixa o overlay visível ("active" nos modais, "open" na gaveta);
   *   closeSelector: botões que fecham o modal.
   */
  constructor(overlay, { router, openAction, openClass = "active", closeSelector } = {}) {
    super(overlay);
    this.router = router;
    this.openAction = openAction;
    this.openClass = openClass;
    this.closeSelector = closeSelector;
  }

  onMount() {
    if (this.router && this.openAction) {
      this.track(this.router.on(this.openAction, (el, event) => this.open(el, event)));
    }
    if (this.closeSelector) {
      this.findAll(this.closeSelector).forEach((btn) => this.listen(btn, "click", () => this.close()));
    }
    // Clique no fundo escuro (fora do painel) fecha
    this.listen(this.root, "click", (e) => {
      if (e.target === this.root) this.close();
    });
    this.listen(document, "keydown", (e) => {
      if (e.key === "Escape") this.close();
    });
  }

  /** @returns {boolean} */
  get isOpen() {
    return Boolean(this.root?.classList.contains(this.openClass));
  }

  /**
   * Abre o modal.
   * @param {HTMLElement} [trigger] Elemento que pediu a abertura, se houver.
   * @param {Event} [event]
   */
  open(trigger, event) {
    if (!this.root) return;
    this.onOpen(trigger, event);
    this.root.classList.add(this.openClass);
  }

  /** Fecha o modal. */
  close() {
    if (!this.root) return;
    this.root.classList.remove(this.openClass);
    this.onClose();
  }

  /**
   * Ponto de extensão: preparar o conteúdo antes de exibir.
   * @param {HTMLElement} [_trigger]
   * @param {Event} [_event]
   */
  onOpen(_trigger, _event) {}

  /** Ponto de extensão: limpeza depois de fechar. */
  onClose() {}
}
