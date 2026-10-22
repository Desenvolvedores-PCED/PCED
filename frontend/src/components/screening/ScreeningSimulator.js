/**
 * Simulador de Screening Multicritério (#screening): a parte de interface.
 *
 * Conecta os controles da página ao ScreeningModel (cálculo puro) e redesenha
 * o ranking e o RadarChart a cada mudança. O botão de relatório usa o
 * ReportGenerator.
 */

import { Component } from "../../core/Component.js";
import { setHtml } from "../../core/dom.js";
import { html, safeCssColor } from "../../core/html.js";
import { RadarChart } from "./RadarChart.js";
import { ReportGenerator } from "./ReportGenerator.js";
import { CRITERIA, ScreeningModel } from "./ScreeningModel.js";

export class ScreeningSimulator extends Component {
  /**
   * @param {Element | null} section Elemento #screening.
   * @param {{ model: ScreeningModel, radar?: RadarChart, report?: ReportGenerator }} deps
   */
  constructor(section, { model, radar, report }) {
    super(section);
    this.model = model;
    this.radar = radar ?? new RadarChart(section?.querySelector("#screeningRadarSvg") ?? null);
    this.report = report ?? new ReportGenerator();
    /** @type {import("./ScreeningModel.js").ScoredTechnology[]} */
    this.results = [];
  }

  onMount() {
    this.ranking = this.find("#screeningRankingList");
    this.bindWeights();
    this.bindFieldSelect();
    this.update();
    this.listen(this.find("#btnGenerateScreeningReport"), "click", () =>
      this.report.open({ field: this.model.field, results: this.results }),
    );
  }

  /** Cada slider (#weight_<critério>) muda um peso e o rótulo (#val_<critério>). */
  bindWeights() {
    CRITERIA.forEach(({ key }) => {
      const slider = this.find(`#weight_${key}`);
      const label = this.find(`#val_${key}`);
      this.listen(slider, "input", () => {
        const value = parseInt(slider.value, 10);
        this.model.setWeight(key, value);
        if (label) label.textContent = `${value}%`;
        this.update();
      });
    });
  }

  /** Preenche o seletor de campo e recalcula ao trocar. */
  bindFieldSelect() {
    const select = this.find("#screeningFieldSelect");
    if (!select) return;
    setHtml(
      select,
      html`${this.model.fields.map(
        (f) => html`
          <option value="${f.id}" ${f.id === this.model.selectedField && "selected"}>
            ${f.nome} (${f.formacoes}) - ${f.status}
          </option>
        `,
      )}`,
    );
    this.listen(select, "change", () => {
      this.model.selectField(select.value);
      this.update();
    });
  }

  /** Recalcula e redesenha ranking e radar. */
  update() {
    this.results = this.model.compute();
    this.renderRanking();
    this.radar.render(this.results);
  }

  /** Cartões do ranking, do 1º ao último. */
  renderRanking() {
    if (!this.ranking) return;
    setHtml(
      this.ranking,
      html`${this.results.map(
        (tech, rank) => html`
          <div class="card-glass screening-card">
            <div class="screening-card-head">
              <div>
                <span class="badge badge-method screening-rank-badge">${ScreeningModel.rankLabel(rank)}</span>
                <h4 class="screening-card-title">${tech.nome}</h4>
                <p class="screening-card-meta">${tech.tag} • Potencial: ${tech.potencialBacia}</p>
              </div>
              <div class="screening-score">
                <div class="screening-score-value score-${ScreeningModel.scoreBand(tech.finalScore)}">
                  ${tech.finalScore}%
                </div>
                <div class="screening-score-label">Aderência Geral</div>
              </div>
            </div>

            <p class="screening-card-desc">${tech.descricao}</p>

            <div class="screening-progress"><div class="screening-progress-fill"></div></div>

            <details class="screening-gaps">
              <summary class="screening-gaps-summary">
                Lacunas de Dados & Próximos Estudos Identificados (${tech.dataGaps.length})
              </summary>
              <ul class="screening-gaps-list">
                ${tech.dataGaps.map((gap) => html`<li>${gap}</li>`)}
              </ul>
            </details>
          </div>
        `,
      )}`,
    );

    // Cor da tecnologia e largura da barra via CSSOM (a cor da API é validada antes)
    [...this.ranking.querySelectorAll(".screening-card")].forEach((card, i) => {
      const tech = this.results[i];
      card.style.setProperty("--tech-color", safeCssColor(tech.cor, "var(--color-primary)"));
      card.style.setProperty("--score", `${tech.finalScore}%`);
    });
  }
}
