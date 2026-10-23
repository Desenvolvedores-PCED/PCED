/**
 * Animação de entrada ao rolar: elementos com a classe .reveal aparecem
 * suavemente quando entram na tela.
 *
 * Não faz nada se o usuário pediu menos movimento ou se o navegador não tiver
 * IntersectionObserver (os elementos ficam visíveis normalmente).
 */

import { Component } from "../../core/Component.js";
import { prefersReducedMotion } from "../../core/dom.js";

export class RevealOnScroll extends Component {
  constructor() {
    super(document.documentElement);
    /** @type {IntersectionObserver | null} */
    this.observer = null;
  }

  onMount() {
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) return;
    this.root.classList.add("reveal-ready");
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          this.observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
    );
    this.observe(document);
  }

  onUnmount() {
    this.observer?.disconnect();
    this.observer = null;
  }

  /**
   * Passa a observar os elementos .reveal ainda não exibidos dentro de scope.
   * @param {ParentNode} scope
   */
  observe(scope) {
    if (!this.observer) return;
    scope.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => this.observer.observe(el));
  }

  /**
   * Escalona a entrada dos filhos de uma grade, um após o outro.
   * @param {Element} container
   */
  stagger(container) {
    [...container.children].forEach((child, i) => {
      child.classList.add("reveal");
      // Atribuição via CSSOM (não é atributo style="..."), permitida pela CSP
      child.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
    });
    this.observe(container);
  }
}
