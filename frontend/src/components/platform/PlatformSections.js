/**
 * Seções de conteúdo da Plataforma PCED alimentadas pela API:
 *   - ThematicModules: os 11 eixos temáticos (#thematicModulesAccordion);
 *   - RegulatoryTimeline: ritos regulatórios da ANP (#regulatoryTimelineContainer);
 *   - CollaborationDemands: mercado de demandas (#demandsListContainer).
 *
 * Cada uma recebe os dados em render(data) e usa o template html``, que
 * escapa todo texto vindo da API.
 */

import { firstErrorMessage } from "../../core/ApiClient.js";
import { Component } from "../../core/Component.js";
import { setHtml } from "../../core/dom.js";
import { html } from "../../core/html.js";

/** Acordeão dos eixos temáticos de formação. */
export class ThematicModules extends Component {
  /** @param {{ thematicModules: any[] }} data */
  render(data) {
    if (!this.root) return;
    setHtml(
      this.root,
      html`${data.thematicModules.map(
        (mod, index) => html`
          <div class="card-glass module-card">
            <details class="module-details">
              <summary class="module-summary">
                <div class="module-heading">
                  <div class="module-index">${index + 1}</div>
                  <div>
                    <h4 class="module-title">${mod.titulo}</h4>
                    <p class="module-summary-text">${mod.resumo}</p>
                  </div>
                </div>
                <span class="module-expand">Expandir ▾</span>
              </summary>
              <div class="module-body">
                <h5 class="module-topics-title">Tópicos e Aplicação Prática no Campo Escola:</h5>
                <ul class="module-topics">
                  ${mod.topicos.map((topic) => html`<li>${topic}</li>`)}
                </ul>
              </div>
            </details>
          </div>
        `,
      )}`,
    );
  }
}

/** Linha do tempo dos ritos regulatórios. */
export class RegulatoryTimeline extends Component {
  /** @param {{ regulatoryMilestones: any[] }} data */
  render(data) {
    if (!this.root) return;
    setHtml(
      this.root,
      html`${data.regulatoryMilestones.map(
        (milestone, idx) => html`
          <div class="card-glass milestone-card">
            <div class="milestone-head">
              <div class="milestone-heading">
                <div class="milestone-index">${idx + 1}</div>
                <div>
                  <span class="badge badge-opc milestone-phase">${milestone.fase}</span>
                  <h4 class="milestone-title">${milestone.titulo}</h4>
                </div>
              </div>
              <div class="milestone-meta">
                <span class="milestone-deadline">Prazo Médio: ${milestone.prazoMedio}</span>
                <div class="milestone-agency">${milestone.orgao}</div>
              </div>
            </div>
            <p class="milestone-desc">${milestone.descricao}</p>
            <div class="milestone-deliverables">
              ${milestone.entregaveis.map((item) => html`<span class="badge badge-method">${item}</span>`)}
            </div>
          </div>
        `,
      )}`,
    );
  }
}

/** Mercado de demandas de colaboração, com o botão "Manifestar Interesse". */
export class CollaborationDemands extends Component {
  /**
   * @param {Element | null} root
   * @param {import("../../services/RegistrationService.js").RegistrationService} registration
   */
  constructor(root, registration) {
    super(root);
    this.registration = registration;
  }

  onMount() {
    this.listen(this.root, "click", (e) => {
      const btn = e.target.closest("[data-demand-id]");
      if (btn && !btn.disabled) this.expressInterest(btn);
    });
  }

  /** @param {{ collaborationDemands: any[] }} data */
  render(data) {
    if (!this.root) return;
    setHtml(
      this.root,
      html`${data.collaborationDemands.map(
        (dem) => html`
          <div class="card-glass demand-card">
            <div class="demand-head">
              <div>
                <span class="badge badge-transition demand-category">${dem.categoria}</span>
                <h4 class="demand-title">${dem.titulo}</h4>
                <p class="demand-author">Postado por: ${dem.autor}</p>
              </div>
              <span class="badge badge-oil">${dem.status}</span>
            </div>
            <p class="demand-desc">${dem.descricao}</p>
            <div class="demand-footer">
              <span class="demand-count">
                <span data-interest-count>${dem.interessados}</span> grupos interessados
              </span>
              <button type="button" class="btn btn-outline btn-sm" data-demand-id="${dem.id}">
                Manifestar Interesse
              </button>
            </div>
          </div>
        `,
      )}`,
    );
  }

  /**
   * Registra o interesse e atualiza o contador do cartão.
   * @param {HTMLButtonElement} btn
   */
  async expressInterest(btn) {
    btn.disabled = true;
    try {
      const result = await this.registration.expressInterest(btn.dataset.demandId);
      const counter = btn.closest(".demand-card")?.querySelector("[data-interest-count]");
      if (counter) counter.textContent = String(result.interessados);
      btn.textContent = "Interesse registrado";
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      // Mensagem do servidor quando houver (ex.: 429, limite de um interesse por dia nesta demanda)
      alert(firstErrorMessage(err.body) || "Não foi possível registrar o interesse agora. Tente novamente.");
    }
  }
}
