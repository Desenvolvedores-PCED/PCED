/**
 * Gaveta lateral com os detalhes de um campo (#fieldDrawerOverlay).
 *
 * Mostra os dados da ANP, o histórico de produção, quem opera o campo, o
 * acervo científico, a entrevista e o depoimento, além dos botões para abrir o
 * simulador em RV e perguntar ao assistente de IA.
 *
 * Os botões internos usam data-action (tratados pelo ActionRouter), sem
 * onclick inline nem funções globais. Todo dado do campo é escapado.
 */

import { setHtml } from "../core/dom.js";
import { html } from "../core/html.js";
import { Modal } from "./modals/Modal.js";

const PLAY_ICON_PATH = "M8 5v14l11-7z";
const PAUSE_ICON_PATH = "M7 5h4v14H7zM13 5h4v14h-4z";

export class FieldDrawer extends Modal {
  /**
   * @param {Element | null} overlay
   * @param {{
   *   router: import("../core/ActionRouter.js").ActionRouter,
   *   onAskAssistant?: (field: any) => void,
   *   simulatorUrl?: (fieldId: string) => string,
   * }} options
   *   onAskAssistant: chamado pelo botão "Consultar IA";
   *   simulatorUrl: endereço do simulador para um campo.
   */
  constructor(overlay, { router, onAskAssistant = () => {}, simulatorUrl } = {}) {
    super(overlay, { router, openClass: "open", closeSelector: "#fieldDrawerCloseBtn" });
    this.onAskAssistant = onAskAssistant;
    this.simulatorUrl = simulatorUrl || ((id) => `rv.html?campo=${encodeURIComponent(id)}`);
    /** @type {any | null} */
    this.field = null;
  }

  onMount() {
    super.onMount();
    this.track(this.router.on("toggle-audio", (btn) => FieldDrawer.toggleAudio(btn)));
    this.track(this.router.on("open-simulator", () => this.openSimulator()));
    this.track(
      this.router.on("ask-ai-field", () => {
        if (this.field) this.onAskAssistant(this.field);
      }),
    );
  }

  /**
   * Preenche a gaveta com um campo e a abre.
   * @param {any} field Campo vindo de /api/pced-data/.
   */
  show(field) {
    const title = this.find("#drawerFieldTitle");
    const subtitle = this.find("#drawerFieldSubtitle");
    const content = this.find("#drawerFieldContent");
    if (!title || !content) return;

    this.field = field;
    title.textContent = field.nome;
    if (subtitle) subtitle.textContent = `${field.operador} • ${field.municipio} • Bacia do Recôncavo`;

    setHtml(content, FieldDrawer.template(field));
    FieldDrawer.applyBarHeights(content, field.anpData.historicoProducao12m);
    this.open();
  }

  /** Vai para a página do simulador com o campo atual. */
  openSimulator() {
    if (!this.field) return;
    this.close();
    window.location.href = this.simulatorUrl(this.field.id);
  }

  /**
   * Altura de cada barra do histórico: proporcional ao maior mês, mínimo de 15%.
   * @param {number[]} history
   * @returns {number[]} Percentuais.
   */
  static barHeights(history) {
    const maxVal = Math.max(...history, 1);
    return history.map((val) => Math.max((val / maxVal) * 100, 15));
  }

  /**
   * Aplica as alturas das barras via CSSOM (permitido pela CSP, ao contrário de style="...").
   * @param {Element} content
   * @param {number[]} history
   */
  static applyBarHeights(content, history) {
    const heights = FieldDrawer.barHeights(history);
    content.querySelectorAll(".production-bar").forEach((bar, i) => {
      bar.style.setProperty("--bar-height", `${heights[i]}%`);
    });
  }

  /**
   * Player de áudio simulado: alterna entre tocar e pausar.
   * @param {HTMLElement} btn
   */
  static toggleAudio(btn) {
    const playing = btn.getAttribute("aria-pressed") !== "true";
    btn.setAttribute("aria-pressed", String(playing));
    btn.setAttribute("aria-label", playing ? "Pausar entrevista" : "Reproduzir entrevista");
    btn.querySelector("path")?.setAttribute("d", playing ? PAUSE_ICON_PATH : PLAY_ICON_PATH);
    btn.classList.toggle("is-playing", playing);
  }

  /**
   * Conteúdo completo da gaveta.
   * @param {any} field
   */
  static template(field) {
    const anp = field.anpData;
    const log = field.logistica;
    const interview = field.midia.entrevistaExpert;
    const testimonial = field.midia.depoimentoTrabalhador;

    return html`
      <!-- Dados oficiais da ANP -->
      <div>
        <div class="drawer-section-head">
          <h4 class="drawer-title">Painel de Produção & BI ANP (Dados Atualizados)</h4>
          <span class="badge badge-opc">Fonte Oficial: ANP / BDEP</span>
        </div>

        <div class="field-stat-grid">
          <div class="stat-box">
            <div class="stat-val">${anp.producaoOleoBblDia}</div>
            <div class="stat-lbl">Óleo (bbl/dia)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${anp.producaoGasMilM3Dia}</div>
            <div class="stat-lbl">Gás (mil m³/d)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${anp.pocosAtivos}</div>
            <div class="stat-lbl">Poços Ativos</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${anp.bswMedio}%</div>
            <div class="stat-lbl">BSW Médio (Água)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${anp.grauApi}°</div>
            <div class="stat-lbl">Grau API</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${anp.profundidadeMediaM} m</div>
            <div class="stat-lbl">Profundidade Média</div>
          </div>
        </div>
      </div>

      <!-- Histórico de produção dos últimos 12 meses (alturas aplicadas depois, via CSSOM) -->
      <div class="production-chart">
        <div class="production-chart-head">
          <span class="production-chart-title">Evolução da Produção (Últimos 12 Meses)</span>
          <span class="production-chart-trend">Estável (+1.8%)</span>
        </div>
        <div class="production-bars">
          ${anp.historicoProducao12m.map(
            (val, idx) => html`
              <div class="production-bar-col">
                <div class="production-bar" title="${val}"></div>
                <span class="production-bar-label">M${idx + 1}</span>
              </div>
            `,
          )}
        </div>
      </div>

      <!-- Quem opera e trabalha no campo -->
      <div class="drawer-card">
        <h4 class="drawer-title drawer-title-tight">Quem Opera e Trabalha no Campo</h4>
        <div class="drawer-info">
          <p><strong>Concessionário / Operador:</strong> ${field.operador}</p>
          <p><strong>Logística de Escoamento:</strong> ${log.escoamento}</p>
          <p><strong>Instalações de Superfície:</strong> ${log.instalacoes}</p>
          <p><strong>Equipe Operacional:</strong> ${log.equipeLocal}</p>
          <p class="drawer-info-spaced">
            <strong>Grupos de Pesquisa & Instituições:</strong>
            ${log.pesquisaInstituicoes.map(
              (inst) => html`<span class="badge badge-method badge-inline">${inst}</span>`,
            )}
          </p>
        </div>
      </div>

      <!-- Acervo científico (papers, TCCs, teses) -->
      <div>
        <h4 class="drawer-title drawer-title-spaced">
          Acervo Científico & Produção Acadêmica do Campo (${field.academicPapers.length})
        </h4>
        ${field.academicPapers.map(
          (paper) => html`
            <div class="academic-paper-card">
              <h5>${paper.titulo}</h5>
              <div class="paper-meta">
                <strong>${paper.tipo}</strong> • ${paper.autor} (${paper.ano}) • ${paper.instituicao}
              </div>
              <p class="paper-summary">${paper.resumo}</p>
            </div>
          `,
        )}
      </div>

      <!-- Entrevista e depoimento de campo -->
      <div>
        <h4 class="drawer-title drawer-title-spaced">Entrevistas de Experts & Depoimentos de Campo</h4>

        <div class="audio-player-card">
          <button
            type="button"
            class="audio-play-btn"
            data-action="toggle-audio"
            aria-label="Reproduzir entrevista"
            aria-pressed="false"
          >
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PLAY_ICON_PATH}" /></svg>
          </button>
          <div class="audio-waveform-wrapper">
            <div class="audio-info">
              <span class="audio-title">${interview.entrevistado}</span>
              <span class="audio-time">${interview.duracao}</span>
            </div>
            <div class="audio-progress-bar">
              <div class="audio-progress-fill"></div>
            </div>
            <div class="audio-theme">${interview.tema}</div>
          </div>
        </div>

        <div class="drawer-quote">"${interview.trechoTranscricao}"</div>

        <div class="drawer-testimonial">
          <div class="drawer-testimonial-author">
            Depoimento: ${testimonial.autor} (${testimonial.tempoAtuacao})
          </div>
          <div class="drawer-testimonial-text">"${testimonial.depoimento}"</div>
        </div>
      </div>

      <!-- Ações rápidas -->
      <div class="drawer-actions">
        ${
          field.rvDisponivel
            ? html`<button type="button" class="btn btn-primary btn-grow" data-action="open-simulator">
                Abrir no Simulador 3D / RV
              </button>`
            : html`<button type="button" class="btn btn-secondary btn-grow" disabled>
                RV em Desenvolvimento
              </button>`
        }
        <button type="button" class="btn btn-cyan" data-action="ask-ai-field">Consultar IA</button>
      </div>
    `;
  }
}
