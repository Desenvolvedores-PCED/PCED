"use client";

/**
 * Modal do Termo Jurídico e Isenção Técnica. O texto do termo vem da API
 * (legalInstrument em /api/pced-data/) e é escapado pelo React.
 */

import type { LegalInstrument } from "@/types/api";

import { CloseButton, Modal } from "./Modal";

interface LegalModalProps {
  open: boolean;
  onClose: () => void;
  /** null quando a API não respondeu. */
  instrument: LegalInstrument | null;
}

export function LegalModal({ open, onClose, instrument }: LegalModalProps) {
  return (
    <Modal open={open} onClose={onClose} labelledBy="legalModalTitle">
      <div className="modal-container">
        <div className="modal-header">
          <h3 id="legalModalTitle">Instrumento Jurídico &amp; Termo de Isenção</h3>
          <CloseButton onClick={onClose} />
        </div>
        <div className="modal-body">
          {instrument ? (
            <>
              <div className="legal-summary">
                <h4 className="legal-summary-title">{instrument.titulo}</h4>
                <p className="legal-summary-version">{instrument.versao}</p>
              </div>
              <div className="legal-articles">
                {instrument.artigos.map((art) => (
                  <div key={art.num}>
                    <strong className="legal-article-num">{art.num}:</strong>
                    <p className="legal-article-text">{art.texto}</p>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="empty-state">O termo não pôde ser carregado agora. Tente novamente mais tarde.</p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Compreendi e Concordo com os Termos
          </button>
        </div>
      </div>
    </Modal>
  );
}
