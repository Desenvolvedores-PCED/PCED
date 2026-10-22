/**
 * Classe base dos componentes de interface.
 *
 * Um componente cuida de um pedaço da página (o elemento "root"). O ciclo de
 * vida é simples:
 *   - mount(): liga eventos e faz a primeira renderização (chama onMount);
 *   - unmount(): desfaz tudo o que foi ligado com listen()/track() (chama onUnmount).
 *
 * Os eventos ligados com this.listen() são lembrados e removidos sozinhos no
 * unmount, evitando ouvintes "órfãos" quando um componente é recriado.
 */

export class Component {
  /**
   * @param {Element | null} root Elemento raiz do componente (pode não existir na página).
   */
  constructor(root) {
    this.root = root;
    this.mounted = false;
    /** @type {Array<() => void>} */
    this.disposers = [];
  }

  /**
   * Monta o componente. Se o elemento raiz não existir na página, não faz nada.
   * @returns {this}
   */
  mount() {
    if (this.mounted || !this.root) return this;
    this.mounted = true;
    this.onMount();
    return this;
  }

  /** Desmonta o componente e remove todos os ouvintes registrados. */
  unmount() {
    if (!this.mounted) return;
    this.onUnmount();
    this.disposers.splice(0).forEach((dispose) => dispose());
    this.mounted = false;
  }

  /** Ponto de extensão: ligar eventos e renderizar. */
  onMount() {}

  /** Ponto de extensão: limpeza extra (timers, observadores...). */
  onUnmount() {}

  /**
   * Liga um ouvinte de evento que será removido no unmount.
   * @param {EventTarget} target
   * @param {string} type
   * @param {EventListenerOrEventListenerObject} handler
   * @param {AddEventListenerOptions | boolean} [options]
   */
  listen(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this.disposers.push(() => target.removeEventListener(type, handler, options));
  }

  /**
   * Guarda uma função de limpeza para rodar no unmount (ex.: o retorno de ActionRouter.on).
   * @param {() => void} dispose
   */
  track(dispose) {
    this.disposers.push(dispose);
  }

  /**
   * Busca um elemento dentro do componente.
   * @param {string} selector
   * @returns {HTMLElement | null}
   */
  find(selector) {
    return this.root ? this.root.querySelector(selector) : null;
  }

  /**
   * Busca todos os elementos dentro do componente.
   * @param {string} selector
   * @returns {HTMLElement[]}
   */
  findAll(selector) {
    return this.root ? [...this.root.querySelectorAll(selector)] : [];
  }
}
