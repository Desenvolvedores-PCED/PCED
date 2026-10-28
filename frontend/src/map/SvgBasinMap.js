/**
 * Mapa esquemático da Bacia do Recôncavo desenhado em SVG (implementação de MapView).
 *
 * O desenho base é fixo (basinSvg.js); os marcadores dos campos são gerados a
 * partir da API com o template html``, que escapa nomes e ids. Cliques nos
 * marcadores são tratados por delegação no próprio <svg>.
 */

import { setHtml } from "../core/dom.js";
import { html } from "../core/html.js";
import { BASIN_DEFS_AND_LAYERS, LAYER_ELEMENT_IDS } from "./basinSvg.js";
import { MapView } from "./MapView.js";

/** Cor do marcador por tipo de campo (o padrão é óleo). */
const PIN_COLORS = {
  oleo: "#f59e0b",
  gas: "#3b82f6",
  transicao: "#10b981",
  opc: "#8b5cf6",
};

export class SvgBasinMap extends MapView {
  /** @param {SVGSVGElement | null} svg Elemento #reconcavoMapSvg. */
  constructor(svg) {
    super();
    this.svg = svg;
    /** @type {Map<string, import("./MapView.js").MapField>} */
    this.fields = new Map();
    this.onClick = this.onClick.bind(this);
    this.svg?.addEventListener("click", this.onClick);
  }

  /** @param {import("./MapView.js").MapField[]} fields */
  render(fields) {
    this.fields = new Map(fields.map((field) => [String(field.id), field]));
    if (!this.svg) return;
    setHtml(
      this.svg,
      html`
        ${BASIN_DEFS_AND_LAYERS}
        <!-- Marcadores dos campos de petróleo e gás -->
        <g id="fieldPinsGroup">${fields.map((field) => this.pinTemplate(field))}</g>
      `,
    );
  }

  /**
   * Marcador de um campo: anel pulsante, ponto central e rótulo com o nome.
   * @param {import("./MapView.js").MapField} field
   */
  pinTemplate(field) {
    const isDemo = field.id === "quiambina" || field.id === "mamoeiro";
    const color = PIN_COLORS[field.tipo] || PIN_COLORS.oleo;
    const labelText = isDemo ? field.nome : `${field.nome} (em estruturação)`;
    const labelWidth = labelText.length * 6.8 + 14;
    return html`
      <g
        class="map-pin-item${!isDemo ? " is-standby" : ""}"
        id="pin-${field.id}"
        data-field-id="${field.id}"
        transform="translate(${Number(field.mapX) || 0}, ${Number(field.mapY) || 0})"
        style="${!isDemo ? "cursor: default; opacity: 0.65;" : "cursor: pointer;"}"
      >
        ${isDemo ? html`<circle cx="0" cy="0" r="14" fill="${color}" opacity="0.25" class="pin-pulse" />` : ""}
        <circle
          cx="0"
          cy="0"
          r="${isDemo ? 8 : 6}"
          fill="${color}"
          stroke="#ffffff"
          stroke-width="${isDemo ? 2 : 1.5}"
          ${isDemo ? 'filter="url(#glowGold)"' : ""}
        />
        <rect
          x="12"
          y="-12"
          width="${labelWidth}"
          height="22"
          rx="4"
          fill="${isDemo ? "rgba(10, 14, 23, 0.9)" : "rgba(10, 14, 23, 0.75)"}"
          stroke="${isDemo ? "rgba(245, 158, 11, 0.4)" : "rgba(255,255,255,0.12)"}"
          stroke-width="1"
        />
        <text x="18" y="3" fill="${isDemo ? "#ffffff" : "#cbd5e1"}" font-family="var(--font-display)" font-size="10" font-weight="${isDemo ? "700" : "500"}">
          ${labelText}
        </text>
      </g>
    `;
  }

  /** @param {(field: import("./MapView.js").MapField) => boolean} isVisible */
  updateVisibility(isVisible) {
    this.pins().forEach((pin) => {
      const field = this.fields.get(pin.dataset.fieldId);
      pin.classList.toggle("is-dimmed", !field || !isVisible(field));
    });
  }

  /**
   * @param {string} layerId "faults" | "pipelines" | "environment" | "opc"
   * @param {boolean} visible
   */
  setLayerVisible(layerId, visible) {
    const elementId = LAYER_ELEMENT_IDS[layerId] || LAYER_ELEMENT_IDS.opc;
    const layer = this.svg?.querySelector(`#${elementId}`);
    if (layer) layer.classList.toggle("hidden", !visible);
  }

  /** @param {string | null} fieldId */
  highlight(fieldId) {
    this.pins().forEach((pin) => pin.classList.toggle("active-pin", pin.dataset.fieldId === fieldId));
  }

  /** @returns {SVGGElement[]} */
  pins() {
    return this.svg ? [...this.svg.querySelectorAll(".map-pin-item")] : [];
  }

  /** Clique em qualquer parte de um marcador seleciona o campo (apenas campos ativos). */
  onClick(event) {
    const pin = event.target.closest(".map-pin-item");
    if (pin && (pin.dataset.fieldId === "quiambina" || pin.dataset.fieldId === "mamoeiro")) {
      this.selectHandler(pin.dataset.fieldId);
    }
  }

  destroy() {
    this.svg?.removeEventListener("click", this.onClick);
  }
}
