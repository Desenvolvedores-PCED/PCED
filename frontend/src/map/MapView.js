/**
 * Contrato de um mapa de campos ("interface" MapView).
 *
 * O MapExplorer (filtros, lista lateral, gaveta do campo) conversa com o mapa
 * só por estes métodos. Assim dá para trocar o desenho atual em SVG
 * (SvgBasinMap) por um mapa real — por exemplo OpenLayers lendo camadas de um
 * QGIS Server via WMS/WFS — sem mexer nos filtros nem na gaveta: basta criar
 * outra classe que estenda MapView e passá-la ao MapExplorer.
 *
 * Camadas conhecidas (ids usados nos botões data-layer): "faults", "pipelines",
 * "environment" e "opc".
 */

/**
 * @typedef {object} MapField
 * @property {string} id      Identificador do campo (slug).
 * @property {string} nome    Nome exibido no marcador.
 * @property {string} tipo    "oleo" | "gas" | "transicao" | "opc".
 * @property {number} mapX    Posição no desenho esquemático (SvgBasinMap).
 * @property {number} mapY
 */

export class MapView {
  constructor() {
    if (new.target === MapView) {
      throw new TypeError("MapView é abstrata: use uma implementação como SvgBasinMap.");
    }
    /** @type {(fieldId: string) => void} */
    this.selectHandler = () => {};
  }

  /**
   * Desenha o mapa base e os marcadores dos campos.
   * @param {MapField[]} _fields
   */
  render(_fields) {
    throw new Error("MapView.render() não implementado.");
  }

  /**
   * Apaga (sem remover) os campos que não passam no filtro.
   * @param {(field: MapField) => boolean} _isVisible
   */
  updateVisibility(_isVisible) {
    throw new Error("MapView.updateVisibility() não implementado.");
  }

  /**
   * Liga ou desliga uma camada temática.
   * @param {string} _layerId
   * @param {boolean} _visible
   */
  setLayerVisible(_layerId, _visible) {
    throw new Error("MapView.setLayerVisible() não implementado.");
  }

  /**
   * Destaca o campo selecionado (ou nenhum, com null).
   * @param {string | null} _fieldId
   */
  highlight(_fieldId) {
    throw new Error("MapView.highlight() não implementado.");
  }

  /**
   * Registra quem deve ser avisado quando o usuário clicar num campo do mapa.
   * @param {(fieldId: string) => void} handler
   */
  onSelect(handler) {
    this.selectHandler = handler;
  }

  /** Libera recursos (ouvintes, camadas remotas...). */
  destroy() {}
}
