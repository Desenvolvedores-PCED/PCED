/**
 * Seção "Mapa Interativo da Bacia do Recôncavo" (#mapa-bacia).
 *
 * Junta as peças do SIG:
 *   - botões de filtro por tipo (data-filter) e por método de elevação (data-method);
 *   - botões de camadas (data-layer);
 *   - lista rápida de campos e contador de campos visíveis;
 *   - o mapa em si (qualquer implementação de MapView);
 *   - a gaveta de detalhes (FieldDrawer), aberta ao escolher um campo.
 *
 * O MapExplorer não sabe como o mapa é desenhado: troca-se SvgBasinMap por
 * outra MapView (ex.: OpenLayers + QGIS Server) sem mudar nada aqui.
 */

import { Component } from "../core/Component.js";
import { setHtml } from "../core/dom.js";
import { html } from "../core/html.js";
import { FieldFilter } from "../map/FieldFilter.js";

/** Classe do selo de tipo na lista rápida. */
const TYPE_BADGES = {
  oleo: "badge-oil",
  gas: "badge-gas",
  transicao: "badge-transition",
  opc: "badge-opc",
};

/** Campos ativos disponíveis para demonstração imediata. */
const ACTIVE_DEMO_FIELDS = new Set(["quiambina", "mamoeiro"]);

export class MapExplorer extends Component {
  /**
   * @param {Element | null} section Elemento #mapa-bacia.
   * @param {{
   *   fields: any[],
   *   map: import("../map/MapView.js").MapView,
   *   drawer: import("./FieldDrawer.js").FieldDrawer,
   * }} deps
   */
  constructor(section, { fields, map, drawer }) {
    super(section);
    this.fields = fields;
    this.map = map;
    this.drawer = drawer;
    this.filter = new FieldFilter();
    this.layers = { faults: true, pipelines: true, opc: true, environment: true };
    /** @type {string | null} */
    this.selectedId = null;
  }

  onMount() {
    this.quickList = this.find("#fieldsQuickList");
    this.counter = this.find("#visibleFieldsCounter");

    this.map.render(this.fields);
    this.map.onSelect((id) => this.select(id));
    this.renderQuickList();

    this.bindPills("[data-filter]", (pill) => this.filter.setCategory(pill.dataset.filter));
    this.bindPills("[data-method]", (pill) => this.filter.setMethod(pill.dataset.method));

    this.findAll(".map-layer-btn[data-layer]").forEach((btn) =>
      this.listen(btn, "click", () => this.toggleLayer(btn)),
    );

    this.listen(this.quickList, "click", (e) => {
      const item = e.target.closest(".field-quick-item[data-field-id]");
      if (item) this.select(item.dataset.fieldId);
    });
  }

  onUnmount() {
    this.map.destroy();
  }

  /**
   * Liga um grupo de botões "pílula" (só um ativo por vez) a uma mudança no filtro.
   * @param {string} attrSelector "[data-filter]" ou "[data-method]".
   * @param {(pill: HTMLElement) => void} applyFilter
   */
  bindPills(attrSelector, applyFilter) {
    const pills = this.findAll(`.category-pill${attrSelector}`);
    pills.forEach((pill) =>
      this.listen(pill, "click", () => {
        pills.forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        applyFilter(pill);
        this.applyFilter();
      }),
    );
  }

  /** Atualiza o mapa e o contador depois de uma mudança de filtro. */
  applyFilter() {
    this.map.updateVisibility((field) => this.filter.matches(field));
    if (this.counter) {
      this.counter.textContent = `${this.filter.count(this.fields)} de ${this.fields.length} campos`;
    }
  }

  /**
   * Liga/desliga a camada do botão clicado.
   * @param {HTMLElement} btn
   */
  toggleLayer(btn) {
    const layer = btn.dataset.layer;
    this.layers[layer] = !this.layers[layer];
    btn.classList.toggle("active", this.layers[layer]);
    this.map.setLayerVisible(layer, this.layers[layer]);
  }

  /** Lista lateral com todos os campos (não é afetada pelos filtros). */
  renderQuickList() {
    if (!this.quickList) return;
    setHtml(
      this.quickList,
      html`${this.fields.map((f) => {
        const isDemo = ACTIVE_DEMO_FIELDS.has(f.id);
        return html`
          <div
            class="field-quick-item${this.selectedId === f.id ? " active" : ""}${!isDemo ? " is-standby" : ""}"
            data-field-id="${f.id}"
            id="sidebar-item-${f.id}"
            style="${!isDemo ? "opacity: 0.65; cursor: default;" : "cursor: pointer;"}"
            title="${!isDemo ? "Campo em fase de consolidação de dados técnicos." : "Clique para abrir detalhes e simulador RV"}"
          >
            <div class="field-quick-info">
              <h4>${f.nome}</h4>
              <p>${f.operador} • ${f.municipio}</p>
            </div>
            <div class="field-quick-badges">
              ${isDemo
                ? html`<span class="badge" style="background: rgba(16, 185, 129, 0.2); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.4);">● Ativo</span>`
                : html`<span class="badge" style="background: rgba(255, 255, 255, 0.05); color: var(--text-dim); border: 1px solid var(--border-subtle);">Em estruturação</span>`}
              <span class="badge ${TYPE_BADGES[f.tipo] || TYPE_BADGES.oleo}"
                >${String(f.tipo).toUpperCase()}</span
              >
              <span class="badge badge-method">${f.metodoElevacao}</span>
            </div>
          </div>
        `;
      })}`,
    );
  }

  /**
   * Seleciona um campo: destaca no mapa e na lista e abre a gaveta de detalhes (somente campos ativos).
   * @param {string} fieldId
   */
  select(fieldId) {
    if (!ACTIVE_DEMO_FIELDS.has(fieldId)) return;
    const field = this.fields.find((f) => f.id === fieldId);
    if (!field) return;
    this.selectedId = fieldId;

    this.map.highlight(fieldId);
    this.findAll(".field-quick-item").forEach((item) =>
      item.classList.toggle("active", item.dataset.fieldId === fieldId),
    );
    this.drawer.show(field);
  }
}
