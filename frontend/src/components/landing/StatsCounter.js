/**
 * Números da landing ([data-stat]): campos, módulos, publicações e parceiros.
 * A contagem anima de 0 até o valor quando o número aparece na tela.
 */

import { Component } from "../../core/Component.js";
import { prefersReducedMotion } from "../../core/dom.js";

const DURATION_MS = 1200;

export class StatsCounter extends Component {
  /** @param {ParentNode} [scope=document] */
  constructor(scope = document) {
    super(scope instanceof Document ? scope.documentElement : scope);
    /** @type {IntersectionObserver | null} */
    this.observer = null;
  }

  /**
   * Calcula os números a partir do conteúdo do site.
   * @param {any} data Resposta de /api/pced-data/.
   * @returns {{ fields: number, modules: number, papers: number, partners: number }}
   */
  static compute(data) {
    const demoFields = (data.fields || []).filter(
      (f) => f.id === "quiambina" || f.id === "mamoeiro",
    );
    return {
      fields: demoFields.length, // 2 campos reais ativos
      modules: 0,
      papers: 0,
      users: data.usersCount || 0,
      partners: (data.sponsors || []).length, // parceiros reais confirmados
    };
  }

  /**
   * Prepara a animação de cada número para quando ele ficar visível.
   * @param {any} data
   */
  render(data) {
    const values = StatsCounter.compute(data);
    this.observer?.disconnect();
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          this.animate(entry.target, values[entry.target.dataset.stat] ?? 0);
          this.observer.unobserve(entry.target);
        });
      },
      { threshold: 0.6 },
    );
    this.findAll("[data-stat]").forEach((el) => this.observer.observe(el));
  }

  onUnmount() {
    this.observer?.disconnect();
  }

  /**
   * Conta de 0 até target com desaceleração no fim (ease-out cúbico).
   * @param {HTMLElement} el
   * @param {number} target
   */
  animate(el, target) {
    if (prefersReducedMotion()) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(target * eased));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
