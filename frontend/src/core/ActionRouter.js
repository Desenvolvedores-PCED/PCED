/**
 * Delegação de eventos por data-action.
 *
 * Em vez de onclick="..." no HTML (que exige funções globais em window e
 * impede uma CSP sem 'unsafe-inline'), os botões declaram o que fazem:
 *
 *   <button data-action="open-legal">Termo</button>
 *
 * e um único ouvinte de clique no documento chama o tratador registrado para
 * aquela ação. Funciona também para botões criados depois (ex.: na gaveta do
 * campo), sem precisar religar eventos a cada renderização.
 */

export class ActionRouter {
  /**
   * @param {Document | Element} [root=document] Onde escutar os cliques.
   */
  constructor(root = document) {
    this.root = root;
    /** @type {Map<string, Set<(el: HTMLElement, event: Event) => void>>} */
    this.handlers = new Map();
    this.onClick = this.onClick.bind(this);
    this.root.addEventListener("click", this.onClick);
  }

  /**
   * Registra um tratador para uma ação.
   * @param {string} action Valor de data-action.
   * @param {(el: HTMLElement, event: Event) => void} handler Recebe o elemento com data-action.
   * @returns {() => void} Função que remove o registro.
   */
  on(action, handler) {
    if (!this.handlers.has(action)) this.handlers.set(action, new Set());
    this.handlers.get(action).add(handler);
    return () => this.handlers.get(action)?.delete(handler);
  }

  /**
   * Encontra o elemento com data-action mais próximo do clique e chama os tratadores.
   * @param {Event} event
   */
  onClick(event) {
    const target = event.target instanceof Element ? event.target.closest("[data-action]") : null;
    if (!target || !this.root.contains(target)) return;
    if (target.matches(":disabled, [aria-disabled='true']")) return;

    const handlers = this.handlers.get(target.dataset.action);
    if (!handlers || !handlers.size) return;
    // Links usados como botão (href="#") não devem pular para o topo
    if (target.tagName === "A" && target.getAttribute("href") === "#") event.preventDefault();
    handlers.forEach((handler) => handler(target, event));
  }

  /** Remove o ouvinte do documento e todos os tratadores. */
  destroy() {
    this.root.removeEventListener("click", this.onClick);
    this.handlers.clear();
  }
}
