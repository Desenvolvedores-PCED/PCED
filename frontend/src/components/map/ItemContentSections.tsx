"use client";

/**
 * As quatro seções de conteúdo da janela de detalhes do mapa: painel de produção (com o gráfico
 * dos últimos 12 meses), quem opera e trabalha, acervo científico e entrevistas/depoimentos.
 *
 * Só desenham o resultado de buildItemContent (src/domain/map/mockContent.ts): a decisão entre
 * dado do site, atributo da ANP e conteúdo ilustrativo fica toda no domínio. Todo texto entra
 * pelo React (escapado); a altura das barras vai por variável CSS (a CSP bloqueia style inline).
 */

import { useRef, useState } from "react";

import { barHeights, formatTrend, productionTrend } from "@/domain/field/production";
import {
  type AcademicSection,
  type InterviewsSection as InterviewsContent,
  type OperatorsSection,
  type ProductionSection,
  type Provenance,
  PROVENANCE_LABELS,
} from "@/domain/map/mockContent";
import { useCssVars } from "@/hooks/useCssVars";

import { StatBox } from "./DetailDrawer";

const PLAY_ICON_PATH = "M8 5v14l11-7z";
const PAUSE_ICON_PATH = "M7 5h4v14H7zM13 5h4v14h-4z";

/** Selo de origem dos dados da seção (nada quando tudo é real). */
export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  if (!provenance) return null;
  return (
    <span className={`badge badge-provenance badge-provenance-${provenance}`}>
      {PROVENANCE_LABELS[provenance]}
    </span>
  );
}

function SectionHead({
  title,
  provenance,
  extra,
}: {
  title: string;
  provenance: Provenance;
  extra?: string | null;
}) {
  return (
    <div className="drawer-section-head">
      <h4 className="drawer-title drawer-title-tight">{title}</h4>
      <span className="drawer-section-badges">
        {extra && <span className="badge badge-opc">{extra}</span>}
        <ProvenanceBadge provenance={provenance} />
      </span>
    </div>
  );
}

/** Barra do histórico: a altura vai por variável CSS. */
function ProductionBar({ value, height, month }: { value: number; height: number; month: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useCssVars(ref, { "--bar-height": `${height}%` });
  return (
    <div className="production-bar-col">
      <div ref={ref} className="production-bar" title={value.toLocaleString("pt-BR")} />
      <span className="production-bar-label">M{month}</span>
    </div>
  );
}

export function ProductionChart({ history }: { history: readonly number[] }) {
  if (!history.length) return null;
  const heights = barHeights(history);
  const trend = productionTrend(history);
  return (
    <div className="production-chart">
      <div className="production-chart-head">
        <span className="production-chart-title">Evolução da Produção (Últimos 12 Meses)</span>
        {trend && <span className="production-chart-trend">{formatTrend(trend)}</span>}
      </div>
      <div className="production-bars">
        {history.map((value, i) => (
          <ProductionBar key={i} value={value} height={heights[i] ?? 0} month={i + 1} />
        ))}
      </div>
    </div>
  );
}

export function ProductionPanel({ section }: { section: ProductionSection }) {
  return (
    <section className="drawer-section" aria-label={section.title}>
      <SectionHead title={section.title} provenance={section.provenance} extra={section.source} />
      <div className="field-stat-grid">
        {section.stats.map((stat) => (
          <StatBox key={stat.label} value={stat.value.text} label={stat.label} />
        ))}
      </div>
      <ProductionChart history={section.history} />
    </section>
  );
}

export function OperatorsCard({ section }: { section: OperatorsSection }) {
  return (
    <section className="drawer-card drawer-section" aria-label={section.title}>
      <SectionHead title={section.title} provenance={section.provenance} />
      {section.subtitle && <p className="drawer-section-subtitle">{section.subtitle}</p>}
      <div className="drawer-info">
        <p>
          <strong>Concessionário / Operador:</strong> {section.operator.text}
        </p>
        <p>
          <strong>Logística de Escoamento:</strong> {section.flow.text}
        </p>
        <p>
          <strong>Instalações de Superfície:</strong> {section.facilities.text}
        </p>
        <p>
          <strong>Equipe Operacional:</strong> {section.team.text}
        </p>
        <p className="drawer-info-spaced">
          <strong>Grupos de Pesquisa &amp; Instituições:</strong>{" "}
          {section.institutions.items.map((inst) => (
            <span key={inst} className="badge badge-method badge-inline">
              {inst}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}

export function AcademicCollection({ section }: { section: AcademicSection }) {
  return (
    <section className="drawer-section" aria-label={section.title}>
      <SectionHead title={section.title} provenance={section.provenance} />
      {section.subtitle && <p className="drawer-section-subtitle">{section.subtitle}</p>}
      {section.papers.map((paper) => (
        <div key={`${paper.titulo}-${paper.ano}`} className="academic-paper-card">
          <h5>{paper.titulo}</h5>
          <div className="paper-meta">
            <strong>{paper.tipo}</strong> • {paper.autor} ({paper.ano}) • {paper.instituicao}
          </div>
          <p className="paper-summary">{paper.resumo}</p>
        </div>
      ))}
    </section>
  );
}

/** Player de áudio simulado (alterna o ícone entre tocar e pausar). */
function InterviewPlayer({ interview }: { interview: NonNullable<InterviewsContent["interview"]> }) {
  const [playing, setPlaying] = useState(false);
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
      <div className="drawer-quote">&ldquo;{interview.trecho}&rdquo;</div>
    </>
  );
}

export function InterviewsSection({ section }: { section: InterviewsContent }) {
  return (
    <section className="drawer-section" aria-label={section.title}>
      <SectionHead title={section.title} provenance={section.provenance} />
      {section.interview && <InterviewPlayer interview={section.interview} />}
      {section.testimonial && (
        <div className="drawer-testimonial">
          <div className="drawer-testimonial-author">
            Depoimento: {section.testimonial.autor} ({section.testimonial.tempoAtuacao})
          </div>
          <div className="drawer-testimonial-text">&ldquo;{section.testimonial.depoimento}&rdquo;</div>
        </div>
      )}
    </section>
  );
}
