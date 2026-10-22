/**
 * Modal do Termo Jurídico e Isenção Técnica (#legalModalOverlay).
 *
 * Abre por qualquer botão com data-action="open-legal". O texto do termo vem
 * da API (legalInstrument em /api/pced-data/) e é sempre escapado.
 */

import { setHtml } from "../../core/dom.js";
import { html } from "../../core/html.js";
import { Modal } from "./Modal.js";

export class LegalModal extends Modal {
  /**
   * @param {Element | null} overlay
   * @param {import("../../core/ActionRouter.js").ActionRouter} router
   */
  constructor(overlay, router) {
    super(overlay, {
      router,
      openAction: "open-legal",
      closeSelector: "#legalModalClose, #legalModalAccept",
    });
    /** @type {{ titulo: string, versao: string, artigos: Array<{num: string, texto: string}> } | null} */
    this.instrument = null;
  }

  /**
   * Define o termo exibido (chega depois, quando a API responde).
   * @param {LegalModal["instrument"]} instrument
   */
  setInstrument(instrument) {
    this.instrument = instrument;
  }

  onOpen() {
    const body = this.find("#legalModalBody");
    if (!body || !this.instrument) return;
    const { titulo, versao, artigos } = this.instrument;

    setHtml(
      body,
      html`
        <div class="legal-summary">
          <h4 class="legal-summary-title">${titulo}</h4>
          <p class="legal-summary-version">${versao}</p>
        </div>

        <div class="legal-articles">
          ${artigos.map(
            (art) => html`
              <div>
                <strong class="legal-article-num">${art.num}:</strong>
                <p class="legal-article-text">${art.texto}</p>
              </div>
            `,
          )}
        </div>
      `,
    );
  }
}
