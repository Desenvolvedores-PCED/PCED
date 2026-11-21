"use client";

/**
 * Conteúdo do acervo do PCED para um campo da ANP aberto na gaveta: acervo científico,
 * entrevista com especialista, depoimento de quem trabalha no campo e o botão do simulador
 * em RV. Só aparece quando o campo da ANP tem o mesmo nome (normalizado) de um campo do
 * conteúdo do site (ver matchSeedField em src/domain/map/anpSearch.ts). Todo dado do campo é escapado pelo React.
 */

import Link from "next/link";
import { useState } from "react";

import { simulatorUrl } from "@/lib/routes";
import type { Field } from "@/types/api";

const PLAY_ICON_PATH = "M8 5v14l11-7z";
const PAUSE_ICON_PATH = "M7 5h4v14H7zM13 5h4v14h-4z";

/** Player de áudio simulado (alterna o ícone entre tocar e pausar). */
function InterviewPlayer({ field }: { field: Field }) {
  const [playing, setPlaying] = useState(false);
  const interview = field.midia.entrevistaExpert;
  if (!interview) return null;
  return (
    <>
      <div className="audio-player-card">
        <button
          type="button"
          className={`audio-play-btn${playing ? " is-playing" : ""}`}
          aria-label={playing ? "Pausar entrevista" : "Reproduzir entrevista"}
          aria-pressed={playing}
          onClick={() => setPlaying((value) => !value)}
        >
          <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={playing ? PAUSE_ICON_PATH : PLAY_ICON_PATH} />
          </svg>
        </button>
        <div className="audio-waveform-wrapper">
          <div className="audio-info">
            <span className="audio-title">{interview.entrevistado}</span>
            <span className="audio-time">{interview.duracao}</span>
          </div>
          <div className="audio-progress-bar">
            <div className="audio-progress-fill" />
          </div>
          <div className="audio-theme">{interview.tema}</div>
        </div>
      </div>
      <div className="drawer-quote">&ldquo;{interview.trechoTranscricao}&rdquo;</div>
    </>
  );
}

export function FieldExtras({ field }: { field: Field }) {
  const testimonial = field.midia.depoimentoTrabalhador;
  const hasMedia = Boolean(field.midia.entrevistaExpert || testimonial);

  return (
    <>
      {/* Acervo científico (papers, TCCs, teses) */}
      {field.academicPapers.length > 0 && (
        <div>
          <h4 className="drawer-title drawer-title-spaced">
            Acervo Científico &amp; Produção Acadêmica do Campo ({field.academicPapers.length})
          </h4>
          {field.academicPapers.map((paper) => (
            <div key={`${paper.titulo}-${paper.ano}`} className="academic-paper-card">
              <h5>{paper.titulo}</h5>
              <div className="paper-meta">
                <strong>{paper.tipo}</strong> • {paper.autor} ({paper.ano}) • {paper.instituicao}
              </div>
              <p className="paper-summary">{paper.resumo}</p>
            </div>
          ))}
        </div>
      )}

      {/* Entrevista e depoimento de campo */}
      {hasMedia && (
        <div>
          <h4 className="drawer-title drawer-title-spaced">
            Entrevistas de Experts &amp; Depoimentos de Campo
          </h4>
          <InterviewPlayer field={field} />
          {testimonial && (
            <div className="drawer-testimonial">
              <div className="drawer-testimonial-author">
                Depoimento: {testimonial.autor} ({testimonial.tempoAtuacao})
              </div>
              <div className="drawer-testimonial-text">&ldquo;{testimonial.depoimento}&rdquo;</div>
            </div>
          )}
        </div>
      )}

      <div className="drawer-actions">
        {field.rvDisponivel ? (
          <Link href={simulatorUrl(field.id)} className="btn btn-primary btn-grow">
            Abrir no Simulador 3D / RV
          </Link>
        ) : (
          <button type="button" className="btn btn-secondary btn-grow" disabled>
            RV em Desenvolvimento
          </button>
        )}
      </div>
    </>
  );
}
