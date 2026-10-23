/**
 * Filtro dos campos do mapa (lógica pura, sem DOM).
 *
 * Dois critérios combinados: tipo de fluido/uso ("oleo", "gas", "transicao",
 * "opc") e método de elevação ("BM", "BCP", "BCS", "GasLift", "GasStation").
 * "all" em qualquer um deles significa "sem filtro".
 */

export class FieldFilter {
  constructor() {
    this.category = "all";
    this.method = "all";
  }

  /**
   * @param {string} category Valor do botão data-filter.
   * @returns {this}
   */
  setCategory(category) {
    this.category = category || "all";
    return this;
  }

  /**
   * @param {string} method Valor do botão data-method.
   * @returns {this}
   */
  setMethod(method) {
    this.method = method || "all";
    return this;
  }

  /**
   * Indica se um campo passa nos dois filtros.
   * @param {{ tipo: string, metodoElevacao: string }} field
   * @returns {boolean}
   */
  matches(field) {
    if (this.category !== "all" && field.tipo !== this.category) return false;
    if (this.method !== "all" && field.metodoElevacao !== this.method) return false;
    return true;
  }

  /**
   * Quantos campos passam no filtro.
   * @param {Array<{ tipo: string, metodoElevacao: string }>} fields
   * @returns {number}
   */
  count(fields) {
    return fields.filter((field) => this.matches(field)).length;
  }
}
