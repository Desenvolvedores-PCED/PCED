/**
 * Funções auxiliares de DOM usadas pelos componentes.
 *
 * O ponto principal é setHtml(): a única forma, no projeto, de colocar HTML
 * gerado por JavaScript na página. Ela só aceita SafeHtml (do template html``),
 * então todo dado interpolado já chega escapado.
 */

import { SafeHtml } from "./html.js";

/**
 * Atalho para querySelector.
 * @template {Element} T
 * @param {string} selector
 * @param {ParentNode} [scope=document]
 * @returns {T | null}
 */
export function $(selector, scope = document) {
  return scope.querySelector(selector);
}

/**
 * Atalho para querySelectorAll, já convertido em array.
 * @param {string} selector
 * @param {ParentNode} [scope=document]
 * @returns {Element[]}
 */
export function $$(selector, scope = document) {
  return [...scope.querySelectorAll(selector)];
}

/**
 * Substitui o conteúdo de um elemento por um HTML seguro.
 * @param {Element} element
 * @param {SafeHtml} content Resultado de html`...` ou raw().
 * @throws {TypeError} Se receber uma string comum (possível XSS).
 */
export function setHtml(element, content) {
  if (!(content instanceof SafeHtml)) {
    throw new TypeError("setHtml só aceita SafeHtml (use o template html``).");
  }
  element.innerHTML = content.value;
}

/**
 * Cria um elemento com classe e texto (sempre como texto, nunca como HTML).
 * @param {string} tag
 * @param {{ className?: string, text?: string, attrs?: Record<string, string> }} [options]
 * @returns {HTMLElement}
 */
export function createElement(tag, { className, text, attrs } = {}) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  if (attrs) Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
  return el;
}

/**
 * Indica se o usuário pediu menos animações nas preferências do sistema.
 * @returns {boolean}
 */
export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Lê um valor JSON do sessionStorage sem quebrar se o armazenamento estiver
 * bloqueado ou o conteúdo estiver corrompido.
 * @param {string} key
 * @returns {unknown | null}
 */
export function readSessionJson(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

/**
 * Grava um valor JSON no sessionStorage, ignorando falhas (ex.: navegação privada).
 * @param {string} key
 * @param {unknown} value
 */
export function writeSessionJson(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sem armazenamento: o estado vale só para esta página
  }
}
