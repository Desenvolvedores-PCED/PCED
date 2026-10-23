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
    this.dataSource = this.find("#screeningDataSource");
    this.bindWeights();
    this.bindFieldSelect();
    this.bindMaturityFilter();
    this.renderReferences();
    this.update();
    this.listen(this.find("#btnGenerateScreeningReport"), "click", () =>
      this.report.open({ field: this.model.field, results: this.results, references: this.model.references }),
    );
  }

  /** Filtro "somente tecnologias comprovadas ou maduras". */
  bindMaturityFilter() {
    const checkbox = this.find("#screeningOnlyProven");
    if (!checkbox) return;
    this.listen(checkbox, "change", () => {
      this.model.setOnlyProven(checkbox.checked);
      this.update();
    });
  }

  /** Lista das referências do método (no bloco "Método e referências"). */
  renderReferences() {
    const list = this.find("#screeningReferences");
    if (!list) return;
    setHtml(list, html`${this.model.references.map((ref) => html`<li>${ref.citacao}</li>`)}`);
  }

  /** Avisa de onde vêm os dados de reservatório do campo avaliado. */
  renderDataSource() {
    if (!this.dataSource) return;
    const source = this.model.field?.reservatorio?.fonte;
    this.dataSource.textContent = source ? `Dados de reservatório: ${source}` : "";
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
    this.renderDataSource();
    this.renderRanking();
    this.radar.render(this.results);
  }

  /** Selo de maturidade tecnológica (ESTMAP), com a justificativa na dica. */
  static maturityBadge(tech) {
    const level = tech.maturidade?.nivel;
    if (!level) return "";
    return html`<span class="maturity-badge maturity-${level}" title="${tech.maturidade.descricao ?? ""}">
      ${ScreeningModel.maturityLabel(level)}
    </span>`;
  }

  /** Tabela com cada parâmetro avaliado: valor do campo, critério, resultado e fonte. */
  static evaluationsTable(tech) {
    if (!tech.avaliacoes.length) return "";
    const statusLabel = {
      aprovado: "Atende (1)",
      incerto: "Incerto (0,5)",
      reprovado: "Elimina (0)",
      sem_dado: "Sem dado (0,5)",
    };
    return html`
      <details class="screening-criteria">
        <summary class="screening-gaps-summary">Critérios do método avaliados no campo (${tech.avaliacoes.length})</summary>
        <div class="screening-criteria-scroll">
          <table class="screening-criteria-table">
            <thead>
              <tr>
                <th scope="col">Parâmetro</th>
                <th scope="col">Valor no campo</th>
                <th scope="col">Critério</th>
                <th scope="col">Resultado</th>
              </tr>
            </thead>
            <tbody>
              ${tech.avaliacoes.map(
                (e) => html`
                  <tr class="criteria-${e.status}">
                    <th scope="row" title="${e.fonte ?? ""}">${e.nome}</th>
                    <td>${e.valor}</td>
                    <td title="${e.nota ?? ""}">
                      ${e.criterio}${e.incerto ? html`<br /><small>incerto: ${e.incerto}</small>` : ""}
                    </td>
                    <td>${e.tipo === "gng" ? statusLabel[e.status] : `${Math.round(e.score * 100)}% do melhor`}</td>
                  </tr>
                `,
              )}
            </tbody>
          </table>
        </div>
      </details>
    `;
  }

  /** Cartões do ranking: viáveis do 1º ao último, depois as eliminadas. */
  renderRanking() {
    if (!this.ranking) return;
    if (!this.results.length) {
      setHtml(
        this.ranking,
        html`<p class="screening-empty">Nenhuma tecnologia passa no filtro de maturidade.</p>`,
      );
      return;
    }
    let rank = 0;
    setHtml(
      this.ranking,
      html`${this.results.map(
        (tech) => html`
          <div class="card-glass screening-card ${tech.eliminada && "is-eliminated"}">
            <div class="screening-card-head">
              <div>
                <span class="badge badge-method screening-rank-badge">
                  ${tech.eliminada ? "Eliminada neste campo" : ScreeningModel.rankLabel(rank++)}
                </span>
                ${ScreeningSimulator.maturityBadge(tech)}
                <h4 class="screening-card-title">${tech.nome}</h4>
                <p class="screening-card-meta">${tech.tag} • Potencial: ${tech.potencialBacia}</p>
              </div>
              <div class="screening-score">
                <div class="screening-score-value score-${tech.eliminada ? "out" : ScreeningModel.scoreBand(tech.finalScore)}">
                  ${tech.eliminada ? "—" : `${tech.finalScore}%`}
                </div>
                <div class="screening-score-label">${tech.eliminada ? "Não atende" : "Aderência Geral"}</div>
              </div>
            </div>

            ${
              tech.eliminada
                ? html`<ul class="screening-elimination">
                  ${tech.motivosEliminacao.map(
                    (e) => html`<li><strong>${e.nome}</strong>: ${e.valor} (exige ${e.criterio})</li>`,
                  )}
                </ul>`
                : ""
            }

            <p class="screening-card-desc">${tech.descricao}</p>

            <div class="screening-progress"><div class="screening-progress-fill"></div></div>

            ${ScreeningSimulator.evaluationsTable(tech)}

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
