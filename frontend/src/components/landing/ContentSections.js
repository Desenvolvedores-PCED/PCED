/**
 * Seções da landing alimentadas pela API: equipe, publicações e parceiros.
 *
 * Cada seção é um componente pequeno com render(data). Todo texto vindo da
 * API passa pelo template html``, que escapa as interpolações.
 */

import { Component } from "../../core/Component.js";
import { setHtml } from "../../core/dom.js";
import { html, raw } from "../../core/html.js";
import { initials } from "../../core/text.js";

const EMPTY = (message) => html`<p class="empty-state">${message}</p>`;

/** Base das grades com esqueleto de carregamento (aria-busy) e entrada escalonada. */
class RevealGrid extends Component {
  /**
   * @param {Element | null} root
   * @param {import("./RevealOnScroll.js").RevealOnScroll} [reveal]
   */
  constructor(root, reveal) {
    super(root);
    this.reveal = reveal;
  }

  /**
   * Coloca o conteúdo, tira o estado de carregamento e anima a entrada.
   * @param {import("../../core/html.js").SafeHtml | import("../../core/html.js").SafeHtml[]} content
   *   Um trecho ou uma lista de cartões.
   */
  fill(content) {
    if (!this.root) return;
    setHtml(this.root, html`${content}`);
    this.root.removeAttribute("aria-busy");
    this.reveal?.stagger(this.root);
  }

  /** Troca o esqueleto por uma mensagem quando a API falha. */
  showFailure() {
    if (!this.root) return;
    setHtml(this.root, EMPTY("Conteúdo indisponível no momento."));
    this.root.removeAttribute("aria-busy");
  }
}

/** Grade "Equipe" (#researchTeamGrid). */
export class TeamGrid extends RevealGrid {
  /** @param {{ researchTeam: any[] }} data */
  render(data) {
    this.fill(
      data.researchTeam.length
        ? data.researchTeam.map(
            (member) => html`
              <article class="team-card">
                <div class="team-card-head">
                  <div class="team-avatar" aria-hidden="true">${initials(member.nome)}</div>
                  <div>
                    <h3>${member.nome}</h3>
                    <div class="team-role">${member.cargo}</div>
                  </div>
                </div>
                <p class="team-bio">${member.bio}</p>
                <div class="team-meta">
                  <span>${member.instituicao}</span>
                  <span class="badge badge-method">${member.area}</span>
                </div>
              </article>
            `,
          )
        : EMPTY("A equipe ainda não foi cadastrada."),
    );
  }
}

/** Lista "Publicações" (#publicationsList): os trabalhos mais recentes de todos os campos. */
export class PublicationsList extends RevealGrid {
  /**
   * @param {Element | null} root
   * @param {import("./RevealOnScroll.js").RevealOnScroll} [reveal]
   * @param {number} [limit=3] Quantas publicações mostrar.
   */
  constructor(root, reveal, limit = 3) {
    super(root, reveal);
    this.limit = limit;
  }

  /**
   * Junta os trabalhos de todos os campos, do mais novo para o mais antigo.
   * @param {{ fields: any[] }} data
   * @param {number} limit
   * @returns {any[]}
   */
  static latest(data, limit) {
    return data.fields
      .flatMap((field) => (field.academicPapers || []).map((paper) => ({ ...paper, campo: field.nome })))
      .sort((a, b) => b.ano - a.ano)
      .slice(0, limit);
  }

  /** @param {{ fields: any[] }} data */
  render(data) {
    const papers = PublicationsList.latest(data, this.limit);
    this.fill(
      papers.length
        ? papers.map(
            (paper) => html`
              <article class="publication-card">
                <div class="publication-top">
                  <span class="badge badge-gas">${paper.tipo}</span>
                  <span class="badge" style="background: rgba(245, 158, 11, 0.15); color: var(--color-primary-light); border: 1px solid rgba(245, 158, 11, 0.3); font-size: 0.72rem;">Acervo em consolidação</span>
                  <span class="publication-year">${paper.ano}</span>
                </div>
                <h3>${paper.titulo}</h3>
                <p>${paper.resumo}</p>
                <div class="publication-meta">${paper.autor} • ${paper.campo}</div>
              </article>
            `,
          )
        : EMPTY("Nenhuma publicação cadastrada ainda."),
    );
  }
}

/** Faixa contínua de parceiros (#sponsorsRow). A lista é duplicada para o looping sem emenda. */
export class PartnersMarquee extends Component {
  /** @param {{ sponsors: any[] }} data */
  render(data) {
    if (!this.root) return;
    const logoMap = {
      "SENAI CIMATEC": "assets/images/partners/senai_cimatec.svg",
      "UFRB": "assets/images/partners/ufrb.png",
      "Austral Energy Consulting": "assets/images/partners/austral.jpg",
      "ETEP Oilfield Equipment": "assets/images/partners/etep.jpg",
    };

    // A duplicata leva aria-hidden: leitores de tela leem cada parceiro uma vez só
    const chip = (sponsor, hidden) => {
      const logoUrl = sponsor.logo || logoMap[sponsor.nome];
      return html`
        <li class="partner-chip" ${hidden && raw('aria-hidden="true"')}>
          <span class="partner-mark ${logoUrl ? "has-logo" : ""}" aria-hidden="true">
            ${logoUrl
              ? raw(`<img class="partner-logo-img" src="${logoUrl}" alt="${sponsor.nome}" loading="lazy">`)
              : initials(sponsor.nome)}
          </span>
          <div>
            <div class="partner-name">${sponsor.nome}</div>
            <div class="partner-desc">${sponsor.desc}</div>
          </div>
        </li>
      `;
    };
    setHtml(
      this.root,
      html`${data.sponsors.map((s) => chip(s, false))}${data.sponsors.map((s) => chip(s, true))}`,
    );
    this.root.style.setProperty("--marquee-duration", `${Math.max(20, data.sponsors.length * 7)}s`);
  }
}
