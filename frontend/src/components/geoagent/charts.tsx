"use client";

/**
 * Gráficos do Agente Geológico (SVG desenhado à mão, como o radar do screening).
 *
 * Regras de desenho: cores só por classe CSS (a CSP bloqueia estilo inline; os tokens ficam
 * em styles/geoagent.css, com valores próprios para o tema claro e o escuro), barras finas
 * com a ponta de dados arredondada, grade discreta e uma leitura em texto do elemento sob o
 * cursor ou o foco do teclado (todo elemento de dado é focável).
 */

import { type ReactNode, useState } from "react";

import type { Interval } from "@/domain/geoagent/dataset";
import type { Analysis, Sensitivity, TechnologyOutcome } from "@/domain/geoagent/GeoAgent";
import type { ImputationModel } from "@/domain/geoagent/ImputationModel";
import { categoryLabel, formatInput, PARAMETER_IDS, PARAMETER_LABELS } from "@/domain/geoagent/parameters";
import { MAX_SCORE } from "@/domain/geoagent/technologies";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const num = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });

/** Barra horizontal com a ponta de dados arredondada e a base reta. */
function hBar(x: number, y: number, w: number, h: number, r = 4): string {
  if (w <= 0) return "";
  const rr = Math.min(r, w, h / 2);
  return `M${x},${y}h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${h - 2 * rr}a${rr},${rr} 0 0 1 -${rr},${rr}h-${w - rr}z`;
}

/** Coluna vertical com o topo arredondado. */
function vBar(x: number, yBase: number, w: number, h: number, r = 3): string {
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${yBase}v-${h - rr}a${rr},${rr} 0 0 1 ${rr},-${rr}h${w - 2 * rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${h - rr}z`;
}

/** Elemento focável que atualiza a leitura do gráfico. */
function Mark({
  text,
  onShow,
  children,
}: {
  text: string;
  onShow: (t: string) => void;
  children: ReactNode;
}) {
  return (
    <g
      tabIndex={0}
      role="listitem"
      aria-label={text}
      className="geo-mark"
      onMouseEnter={() => onShow(text)}
      onFocus={() => onShow(text)}
    >
      {children}
    </g>
  );
}

/** Figura com título, gráfico e a linha de leitura. */
function ChartFrame({
  title,
  hint,
  readout,
  legend,
  children,
}: {
  title: string;
  hint: string;
  readout: string | null;
  legend?: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="geo-chart">
      <figcaption className="geo-chart-title">{title}</figcaption>
      {legend && <div className="geo-legend">{legend}</div>}
      {children}
      <p className="geo-readout" aria-live="polite">
        {readout ?? hint}
      </p>
    </figure>
  );
}

function LegendItem({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="geo-legend-item">
      <span className={`geo-swatch ${swatch}`} aria-hidden="true" />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------------------------ */

const ROW = 34;
const PAD_TOP = 22;

/** Probabilidade de passar no Go/No-Go de geologia, com o voto dos análogos. */
export function ProbabilityChart({ analysis }: { analysis: Analysis }) {
  const [readout, setReadout] = useState<string | null>(null);
  const rows = analysis.ranking;
  const W = 460;
  const x0 = 96;
  const x1 = 400;
  const H = PAD_TOP + rows.length * ROW + 8;
  const sx = (p: number) => x0 + p * (x1 - x0);
  const vote = analysis.analogos.pGo;

  return (
    <ChartFrame
      title="Chance de passar no Go/No-Go de geologia"
      hint="Passe o cursor ou o foco numa barra para ver os detalhes."
      readout={readout}
      legend={
        <>
          <LegendItem swatch="geo-swatch-s1" label="Agente (cenários)" />
          {analysis.analogos.analogs.length > 0 && (
            <LegendItem swatch="geo-swatch-diamond" label="Análogos reais (k vizinhos)" />
          )}
        </>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="geo-svg"
        role="list"
        aria-label="Probabilidade por tecnologia"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={PAD_TOP - 6} y2={H - 6} className="geo-grid" />
            <text x={sx(t)} y={12} className="geo-tick" textAnchor="middle">
              {pct(t)}
            </text>
          </g>
        ))}
        {rows.map((t, i) => {
          const y = PAD_TOP + i * ROW;
          const v = vote[t.tech.id];
          const text =
            `${t.tech.sigla} (${t.tech.maturidade}): passa em ${pct(t.pGo)} dos cenários` +
            (Number.isFinite(v) ? `; entre os análogos reais, ${pct(v)} passam.` : ".");
          return (
            <Mark key={t.tech.id} text={text} onShow={setReadout}>
              <rect x={0} y={y} width={W} height={ROW} className="geo-hit" />
              <text x={x0 - 12} y={y + ROW / 2 + 5} className="geo-label" textAnchor="end">
                {t.tech.sigla}
              </text>
              <rect x={x0} y={y + 9} width={x1 - x0} height={ROW - 18} className="geo-track" rx={4} />
              <path d={hBar(x0, y + 9, sx(t.pGo) - x0, ROW - 18)} className="geo-fill-s1" />
              {Number.isFinite(v) && (
                <path
                  d={`M${sx(v)},${y + 6}l6,${ROW / 2 - 6}l-6,${ROW / 2 - 6}l-6,-${ROW / 2 - 6}z`}
                  className="geo-diamond"
                />
              )}
              <text x={x1 + 8} y={y + ROW / 2 + 4} className="geo-value">
                {pct(t.pGo)}
              </text>
            </Mark>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

/** Faixa da nota de geologia (P10 a P90) e a mediana, por tecnologia. */
export function ScoreRangeChart({ analysis }: { analysis: Analysis }) {
  const [readout, setReadout] = useState<string | null>(null);
  const rows = analysis.ranking;
  const W = 460;
  const x0 = 96;
  const x1 = 420;
  const H = PAD_TOP + rows.length * ROW + 8;
  const sx = (v: number) => x0 + (v / MAX_SCORE) * (x1 - x0);

  return (
    <ChartFrame
      title={`Nota de geologia (0 a ${MAX_SCORE})`}
      hint="A linha vai do P10 ao P90 dos cenários; o ponto é a mediana."
      readout={readout}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="geo-svg"
        role="list"
        aria-label="Faixa da nota por tecnologia"
      >
        {[0, 3, 6, 9, 12].map((t) => (
          <g key={t}>
            <line x1={sx(t)} x2={sx(t)} y1={PAD_TOP - 6} y2={H - 6} className="geo-grid" />
            <text x={sx(t)} y={12} className="geo-tick" textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        {rows.map((t, i) => {
          const y = PAD_TOP + i * ROW + ROW / 2;
          const text =
            `${t.tech.sigla}: nota mediana ${num(t.p50)}, entre ${num(t.p10)} (P10) e ${num(t.p90)} (P90); ` +
            `média ${num(t.notaEsperada, 2)}.` +
            (t.pGo < 0.01 ? " Descartada em todos os cenários." : "");
          return (
            <Mark key={t.tech.id} text={text} onShow={setReadout}>
              <rect x={0} y={y - ROW / 2} width={W} height={ROW} className="geo-hit" />
              <text x={x0 - 8} y={y + 4} className="geo-label" textAnchor="end">
                {t.tech.sigla}
              </text>
              <line x1={sx(t.p10)} x2={sx(t.p90)} y1={y} y2={y} className="geo-range" />
              <circle cx={sx(t.p50)} cy={y} r={6} className={t.pGo < 0.01 ? "geo-dot-muted" : "geo-dot-s1"} />
            </Mark>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------------------------ */

const HEAT_STEPS = 5;
const heatStep = (v: number) => Math.min(HEAT_STEPS - 1, Math.floor(v * HEAT_STEPS));

/** Nota esperada de cada parâmetro em cada tecnologia (o "porquê" do resultado). */
export function ParameterHeatmap({ analysis }: { analysis: Analysis }) {
  const [readout, setReadout] = useState<string | null>(null);
  const techs = analysis.tecnologias;
  const labelW = 170;
  const cellW = 62;
  const cellH = 28;
  const top = 30;
  const W = labelW + techs.length * cellW + 4;
  const H = top + PARAMETER_IDS.length * cellH + 4;

  return (
    <ChartFrame
      title="Nota de cada parâmetro (1 atende, 0,5 parcial, 0 elimina)"
      hint="Cada célula é a nota esperada. ✕ marca chance de eliminar de 50% ou mais; contorno tracejado é dado estimado."
      readout={readout}
      legend={
        <>
          <span className="geo-legend-item">
            <span className="geo-ramp" aria-hidden="true">
              {Array.from({ length: HEAT_STEPS }, (_, i) => (
                <span key={i} className={`geo-heat-${i}`} />
              ))}
            </span>
            nota esperada 0 → 1
          </span>
          <LegendItem swatch="geo-swatch-dashed" label="estimado pelo agente" />
        </>
      }
    >
      <div className="geo-scroll">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="geo-svg geo-svg-heatmap"
          role="list"
          aria-label="Mapa de calor dos parâmetros por tecnologia"
        >
          {techs.map((t, j) => (
            <text
              key={t.tech.id}
              x={labelW + j * cellW + cellW / 2}
              y={top - 10}
              className="geo-label"
              textAnchor="middle"
            >
              {t.tech.sigla}
            </text>
          ))}
          {PARAMETER_IDS.map((param, i) => (
            <text
              key={param}
              x={labelW - 8}
              y={top + i * cellH + cellH / 2 + 4}
              className="geo-label"
              textAnchor="end"
            >
              {PARAMETER_LABELS[param]}
            </text>
          ))}
          {techs.map((t, j) =>
            t.parametros.map((p) => {
              const i = PARAMETER_IDS.indexOf(p.parametro);
              const x = labelW + j * cellW;
              const y = top + i * cellH;
              const step = heatStep(p.esperado);
              const exact = p.fonte === "medido";
              const value = exact ? num(p.esperado) : num(p.esperado, 2);
              const text =
                `${t.tech.sigla} · ${p.nome} (${p.criterio}). ` +
                (exact
                  ? `Dado medido: nota ${num(p.esperado)}.`
                  : `Dado ${p.fonte === "faixa" ? "em faixa" : "estimado"}: nota 1 em ${pct(p.p1)}, ` +
                    `0,5 em ${pct(p.pHalf)} e 0 em ${pct(p.p0)} dos cenários.`);
              return (
                <Mark key={`${t.tech.id}-${p.parametro}`} text={text} onShow={setReadout}>
                  <rect
                    x={x + 1}
                    y={y + 1}
                    width={cellW - 2}
                    height={cellH - 2}
                    rx={4}
                    className={`geo-heat-${step}${exact ? "" : " geo-cell-estimated"}`}
                  />
                  <text
                    x={x + cellW / 2}
                    y={y + cellH / 2 + 4}
                    textAnchor="middle"
                    className={`geo-heat-text-${step}`}
                  >
                    {p.p0 >= 0.5 ? `✕ ${value}` : value}
                  </text>
                </Mark>
              );
            }),
          )}
        </svg>
      </div>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------------------------ */

/** Quanto cada dado desconhecido pesa na decisão: o que medir primeiro. */
export function SensitivityChart({ outcome }: { outcome: TechnologyOutcome }) {
  const [readout, setReadout] = useState<string | null>(null);
  const decision = outcome.sensibilidadeDecisao;
  const usingScore = decision.length === 0;
  const rows: Sensitivity[] = (usingScore ? outcome.sensibilidadeNota : decision).slice(0, 6);
  const W = 460;
  const x0 = 180;
  const x1 = 400;
  const H = PAD_TOP + Math.max(rows.length, 1) * ROW + 8;
  const max = Math.max(0.0001, ...rows.map((r) => r.indice));
  const sx = (v: number) => x0 + (v / max) * (x1 - x0);

  const title = usingScore
    ? `O que mais mexe na nota de ${outcome.tech.sigla}`
    : `O que mais decide se ${outcome.tech.sigla} passa`;

  return (
    <ChartFrame
      title={title}
      hint={
        usingScore
          ? "A decisão já está definida pelos dados conhecidos; o gráfico mostra o que move a nota."
          : "Fração da incerteza que some ao medir só aquele dado (índice de sensibilidade de 1ª ordem)."
      }
      readout={readout}
    >
      {rows.length === 0 ? (
        <p className="geo-empty">Nenhum dado desconhecido afeta esta tecnologia: o resultado já é exato.</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="geo-svg" role="list" aria-label={title}>
          {rows.map((r, i) => {
            const y = PAD_TOP + i * ROW;
            const text = `${r.label}: explica ${pct(r.indice)} da incerteza ${usingScore ? "da nota" : "sobre passar ou não"}.`;
            return (
              <Mark key={r.key} text={text} onShow={setReadout}>
                <rect x={0} y={y} width={W} height={ROW} className="geo-hit" />
                <text x={x0 - 12} y={y + ROW / 2 + 5} className="geo-label" textAnchor="end">
                  {r.label}
                </text>
                <path d={hBar(x0, y + 9, sx(r.indice) - x0, ROW - 18)} className="geo-fill-s1" />
                <text x={sx(r.indice) + 8} y={y + ROW / 2 + 4} className="geo-value">
                  {pct(r.indice)}
                </text>
              </Mark>
            );
          })}
        </svg>
      )}
    </ChartFrame>
  );
}

/** P10, P50 e P90 agrupados quando coincidem (ex.: "P10 · P50"), para os rótulos não se sobreporem. */
function percentileMarks(outcome: TechnologyOutcome): { value: number; label: string }[] {
  const marks = new Map<number, string[]>();
  (
    [
      ["P10", outcome.p10],
      ["P50", outcome.p50],
      ["P90", outcome.p90],
    ] as const
  ).forEach(([label, value]) => marks.set(value, [...(marks.get(value) ?? []), label]));
  return [...marks].map(([value, labels]) => ({ value, label: labels.join(" · ") }));
}

/** Distribuição da nota de geologia nos cenários, separando aprovados e descartados. */
export function ScoreHistogram({ outcome }: { outcome: TechnologyOutcome }) {
  const [readout, setReadout] = useState<string | null>(null);
  const { aprovado, descartado } = outcome.histograma;
  const W = 460;
  const H = 240;
  const x0 = 36;
  const x1 = 448;
  const yBase = 214;
  const yTop = 58;
  const n = aprovado.length;
  const step = (x1 - x0) / n;
  const max = Math.max(0.0001, ...aprovado.map((a, i) => a + descartado[i]!));
  const sy = (v: number) => (v / max) * (yBase - yTop);
  const sx = (score: number) => x0 + (score * 2 + 0.5) * step;

  return (
    <ChartFrame
      title={`Distribuição da nota de ${outcome.tech.sigla} nos cenários`}
      hint="Cada coluna é uma nota possível (degraus de 0,5). As linhas marcam P10, P50 e P90."
      readout={readout}
      legend={
        <>
          <LegendItem swatch="geo-swatch-s1" label="Aprovado no Go/No-Go" />
          <LegendItem swatch="geo-swatch-muted" label="Descartado (algum parâmetro = 0)" />
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="geo-svg" role="list" aria-label="Histograma da nota">
        <line x1={x0} x2={x1} y1={yBase} y2={yBase} className="geo-axis" />
        {[0, 3, 6, 9, 12].map((t) => (
          <text key={t} x={sx(t)} y={yBase + 16} className="geo-tick" textAnchor="middle">
            {t}
          </text>
        ))}
        {aprovado.map((a, i) => {
          const d = descartado[i]!;
          if (a + d < 0.0005) return null;
          const x = x0 + i * step + 1;
          const w = step - 2;
          const hA = sy(a);
          const hD = sy(d);
          const text = `Nota ${num(i / 2)}: ${pct(a + d)} dos cenários (${pct(a)} aprovados, ${pct(d)} descartados).`;
          return (
            <Mark key={i} text={text} onShow={setReadout}>
              <rect x={x0 + i * step} y={yTop} width={step} height={yBase - yTop} className="geo-hit" />
              {hA > 0 && (
                <path
                  d={hD > 0 ? `M${x},${yBase}v-${hA}h${w}v${hA}z` : vBar(x, yBase, w, hA)}
                  className="geo-fill-s1"
                />
              )}
              {hD > 0 && (
                <path d={vBar(x, yBase - hA - (hA > 0 ? 2 : 0), w, hD)} className="geo-fill-muted" />
              )}
            </Mark>
          );
        })}
        {percentileMarks(outcome).map(({ value, label }, k) => (
          <g key={label}>
            <line
              x1={sx(value)}
              x2={sx(value)}
              y1={yTop - 12 - k * 14}
              y2={yBase}
              className="geo-marker-line"
            />
            <text
              x={sx(value) + (value > 10.5 ? -4 : 4)}
              y={yTop - 14 - k * 14}
              className="geo-tick"
              textAnchor={value > 10.5 ? "end" : "start"}
            >
              {label}
            </text>
          </g>
        ))}
      </svg>
    </ChartFrame>
  );
}

/* ------------------------------------------------------------------------------------ */

const FLUID_SHAPE: Record<string, string> = { oleo: "s1", gas: "s2", oleo_gas: "s3" };

function PointShape({ fluid, x, y }: { fluid: string | undefined; x: number; y: number }) {
  const series = fluid ? FLUID_SHAPE[fluid] : undefined;
  if (series === "s2")
    return <rect x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1.5} className="geo-point-s2" />;
  if (series === "s3") return <path d={`M${x},${y - 5.5}l5.5,9.5h-11z`} className="geo-point-s3" />;
  if (series === "s1") return <circle cx={x} cy={y} r={4.5} className="geo-point-s1" />;
  return <circle cx={x} cy={y} r={4.5} className="geo-point-unknown" />;
}

/**
 * Porosidade × permeabilidade dos intervalos da bacia, com a relação que o modelo aprendeu
 * (na profundidade do caso) e a posição do caso analisado.
 */
export function PorosityPermeabilityChart({
  analysis,
  model,
  intervals,
}: {
  analysis: Analysis;
  model: ImputationModel;
  intervals: readonly Interval[];
}) {
  const [readout, setReadout] = useState<string | null>(null);
  const W = 460;
  const H = 320;
  const x0 = 64;
  const x1 = 448;
  const yTop = 14;
  const yBase = 280;
  const [pMin, pMax] = [0, 35];
  const [kMin, kMax] = [-3, 4];
  const sx = (p: number) => x0 + ((Math.min(pMax, Math.max(pMin, p)) - pMin) / (pMax - pMin)) * (x1 - x0);
  const sy = (logk: number) =>
    yBase - ((Math.min(kMax, Math.max(kMin, logk)) - kMin) / (kMax - kMin)) * (yBase - yTop);

  const points = intervals.flatMap((i) => {
    const p = i.entradas.porosidadePct;
    const k = i.entradas.permeabilidadeMd;
    if (typeof p !== "number" || typeof k !== "number" || k <= 0) return [];
    return [{ i, p, k }];
  });

  const est = (key: "porosidadePct" | "permeabilidadeMd" | "profundidadeM") =>
    analysis.estimativas.find((e) => e.key === key)!;
  const depth = est("profundidadeM").p50!;
  const node = model.node("permeabilidadeMd");
  const line = node
    ? [pMin, pMax].map((p) => {
        const { mu } = model.conditional(node, { porosidadePct: p, profundidadeM: depth });
        return { p, mu, sigma: node.model.residualSd };
      })
    : [];

  const poro = est("porosidadePct");
  const perm = est("permeabilidadeMd");
  const caseKnown = poro.fonte === "medido" && perm.fonte === "medido";

  return (
    <ChartFrame
      title="Porosidade × permeabilidade na bacia e o que o modelo aprendeu"
      hint="A faixa mostra a permeabilidade esperada para cada porosidade (± 1 desvio), na profundidade do caso."
      readout={readout}
      legend={
        <>
          <LegendItem swatch="geo-swatch-s1" label="Óleo" />
          <LegendItem swatch="geo-swatch-s2 geo-swatch-square" label="Gás" />
          <LegendItem swatch="geo-swatch-s3 geo-swatch-triangle" label="Óleo e gás" />
          <LegendItem swatch="geo-swatch-case" label="Caso analisado" />
        </>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="geo-svg"
        role="list"
        aria-label="Dispersão porosidade e permeabilidade"
      >
        {[-3, -1, 1, 3].map((t) => (
          <g key={t}>
            <line x1={x0} x2={x1} y1={sy(t)} y2={sy(t)} className="geo-grid" />
            <text x={x0 - 6} y={sy(t) + 4} className="geo-tick" textAnchor="end">
              {num(10 ** t, 3)}
            </text>
          </g>
        ))}
        {[0, 10, 20, 30].map((t) => (
          <text key={t} x={sx(t)} y={yBase + 16} className="geo-tick" textAnchor="middle">
            {t}%
          </text>
        ))}
        <line x1={x0} x2={x1} y1={yBase} y2={yBase} className="geo-axis" />
        <text x={(x0 + x1) / 2} y={H - 4} className="geo-axis-title" textAnchor="middle">
          Porosidade (%)
        </text>
        <text
          x={12}
          y={(yTop + yBase) / 2}
          className="geo-axis-title"
          textAnchor="middle"
          transform={`rotate(-90 12 ${(yTop + yBase) / 2})`}
        >
          Permeabilidade (mD, log)
        </text>

        {line.length === 2 && (
          <>
            <path
              d={`M${sx(line[0]!.p)},${sy(line[0]!.mu + line[0]!.sigma)}L${sx(line[1]!.p)},${sy(line[1]!.mu + line[1]!.sigma)}L${sx(line[1]!.p)},${sy(line[1]!.mu - line[1]!.sigma)}L${sx(line[0]!.p)},${sy(line[0]!.mu - line[0]!.sigma)}z`}
              className="geo-band"
            />
            <line
              x1={sx(line[0]!.p)}
              y1={sy(line[0]!.mu)}
              x2={sx(line[1]!.p)}
              y2={sy(line[1]!.mu)}
              className="geo-trend"
            />
          </>
        )}

        {points.map(({ i, p, k }) => (
          <Mark
            key={i.id}
            onShow={setReadout}
            text={
              `${i.campo}${i.intervalo ? `, ${i.intervalo} m` : ""}: porosidade ${num(p)} %, permeabilidade ` +
              `${num(k, 3)} mD, fluido ${categoryLabel(i.entradas.fluido).toLowerCase()}.`
            }
          >
            <circle cx={sx(p)} cy={sy(Math.log10(k))} r={9} className="geo-hit" />
            <PointShape fluid={i.entradas.fluido} x={sx(p)} y={sy(Math.log10(k))} />
          </Mark>
        ))}

        <Mark
          onShow={setReadout}
          text={
            caseKnown
              ? `Caso analisado: porosidade ${num(poro.p50!)} %, permeabilidade ${num(perm.p50!, 3)} mD (medidos).`
              : `Caso analisado: porosidade ${num(poro.p10!)} a ${num(poro.p90!)} %, permeabilidade ` +
                `${num(perm.p10!, 3)} a ${num(perm.p90!, 3)} mD (P10–P90 dos cenários).`
          }
        >
          {!caseKnown && (
            <rect
              x={sx(poro.p10!)}
              y={sy(Math.log10(perm.p90!))}
              width={Math.max(2, sx(poro.p90!) - sx(poro.p10!))}
              height={Math.max(2, sy(Math.log10(perm.p10!)) - sy(Math.log10(perm.p90!)))}
              className="geo-case-box"
            />
          )}
          <circle cx={sx(poro.p50!)} cy={sy(Math.log10(perm.p50!))} r={7} className="geo-case-ring" />
        </Mark>
      </svg>
    </ChartFrame>
  );
}

/** Texto curto de uma entrada do intervalo (para tabelas). */
export const shortInput = (
  interval: Interval,
  key: "profundidadeM" | "porosidadePct" | "permeabilidadeMd",
) => (interval.entradas[key] === undefined ? "—" : formatInput(key, interval.entradas[key]));
