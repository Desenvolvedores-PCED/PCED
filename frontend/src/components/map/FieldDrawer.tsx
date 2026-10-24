"use client";

/**
 * Gaveta lateral com os detalhes de um campo: dados da ANP, histórico de produção, quem
 * opera o campo, acervo científico, entrevista e depoimento, além dos botões para abrir o
 * simulador em RV e perguntar ao assistente de IA. Todo dado do campo é escapado pelo React.
 */

import Link from "next/link";
import { useRef, useState } from "react";

import { CloseButton, Modal } from "@/components/modals/Modal";
import { usePlatform } from "@/components/platform/PlatformContext";
import { barHeights, formatTrend, productionTrend } from "@/domain/field/production";
import { useCssVars } from "@/hooks/useCssVars";
import { simulatorUrl } from "@/lib/routes";
import type { Field } from "@/types/api";

const PLAY_ICON_PATH = "M8 5v14l11-7z";
const PAUSE_ICON_PATH = "M7 5h4v14H7zM13 5h4v14h-4z";

/** Valor ou "—" quando o campo não tem o dado. */
const show = (value: number | string | undefined, suffix = "") =>
  value === undefined || value === "" ? "—" : `${value}${suffix}`;

function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-box">
      <div className="stat-val">{value}</div>
      <div className="stat-lbl">{label}</div>
    </div>
  );
}

/** Barra do histórico: a altura vai por variável CSS (a CSP bloqueia style inline). */
function ProductionBar({ value, height, month }: { value: number; height: number; month: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useCssVars(ref, { "--bar-height": `${height}%` });
  return (
    <div className="production-bar-col">
      <div ref={ref} className="production-bar" title={String(value)} />
      <span className="production-bar-label">M{month}</span>
    </div>
  );
}

function ProductionChart({ history }: { history: number[] }) {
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

function DrawerContent({ field, onAskAssistant }: { field: Field; onAskAssistant: () => void }) {
  const anp = field.anpData;
  const log = field.logistica;
  const testimonial = field.midia.depoimentoTrabalhador;

  return (
    <>
      {/* Dados oficiais da ANP */}
      <div>
        <div className="drawer-section-head">
          <h4 className="drawer-title">Painel de Produção &amp; BI ANP (Dados Atualizados)</h4>
          <span className="badge badge-opc">Fonte Oficial: ANP / BDEP</span>
        </div>
        <div className="field-stat-grid">
          <StatBox value={show(anp.producaoOleoBblDia)} label="Óleo (bbl/dia)" />
          <StatBox value={show(anp.producaoGasMilM3Dia)} label="Gás (mil m³/d)" />
          <StatBox value={show(anp.pocosAtivos)} label="Poços Ativos" />
          <StatBox value={show(anp.bswMedio, "%")} label="BSW Médio (Água)" />
          <StatBox value={show(anp.grauApi, "°")} label="Grau API" />
          <StatBox value={show(anp.profundidadeMediaM, " m")} label="Profundidade Média" />
        </div>
      </div>

      <ProductionChart history={anp.historicoProducao12m ?? []} />

      {/* Quem opera e trabalha no campo */}
      <div className="drawer-card">
        <h4 className="drawer-title drawer-title-tight">Quem Opera e Trabalha no Campo</h4>
        <div className="drawer-info">
          <p>
            <strong>Concessionário / Operador:</strong> {field.operador}
          </p>
          <p>
            <strong>Logística de Escoamento:</strong> {show(log.escoamento)}
          </p>
          <p>
            <strong>Instalações de Superfície:</strong> {show(log.instalacoes)}
          </p>
          <p>
            <strong>Equipe Operacional:</strong> {show(log.equipeLocal)}
          </p>
          <p className="drawer-info-spaced">
            <strong>Grupos de Pesquisa &amp; Instituições:</strong>{" "}
            {(log.pesquisaInstituicoes ?? []).map((inst) => (
              <span key={inst} className="badge badge-method badge-inline">
                {inst}
              </span>
            ))}
          </p>
        </div>
      </div>

      {/* Acervo científico (papers, TCCs, teses) */}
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

      {/* Entrevista e depoimento de campo */}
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

      {/* Ações rápidas */}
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
        <button type="button" className="btn btn-cyan" onClick={onAskAssistant}>
          Consultar IA
        </button>
      </div>
    </>
  );
}

interface FieldDrawerProps {
  /** Campo aberto, ou null com a gaveta fechada. */
  field: Field | null;
  onClose: () => void;
}

export function FieldDrawer({ field, onClose }: FieldDrawerProps) {
  const { askAssistant } = usePlatform();

  // A gaveta é modal (o resto da página fica inerte): fecha antes de abrir o chat
  const askAboutField = () => {
    if (!field) return;
    onClose();
    askAssistant(
      `Explique os aspectos técnicos, histórico de produção e método de elevação do ${field.nome}.`,
    );
  };

  return (
    <Modal
      open={field !== null}
      onClose={onClose}
      overlayClass="field-drawer-overlay"
      openClass="open"
      labelledBy="drawerFieldTitle"
    >
      <div className="field-drawer">
        <div className="field-drawer-header">
          <div>
            <span className="badge badge-oil drawer-head-badge">Detalhamento Integrado</span>
            <h3 id="drawerFieldTitle" className="drawer-field-title">
              {field?.nome}
            </h3>
            {field && (
              <p className="drawer-field-subtitle">
                {field.operador} • {field.municipio} • Bacia do Recôncavo
              </p>
            )}
          </div>
          <CloseButton onClick={onClose} label="Fechar detalhes do campo" />
        </div>
        {/* key: cada campo abre com a rolagem no topo */}
        <div key={field?.id} className="field-drawer-body">
          {field && <DrawerContent field={field} onAskAssistant={askAboutField} />}
        </div>
      </div>
    </Modal>
  );
}
