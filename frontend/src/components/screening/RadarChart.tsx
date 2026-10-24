/**
 * Gráfico radar (SVG) que compara as duas tecnologias mais bem colocadas nos oito temas do
 * screening. As eliminadas pelas regras Go/No-Go não entram.
 */

import { CRITERIA, type ScoredTechnology } from "@/domain/screening/ScreeningModel";

const WIDTH = 420;
const HEIGHT = 400;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const MAX_RADIUS = 140;
const LEVELS = [0.2, 0.4, 0.6, 0.8, 1.0];
/** Nota usada no desenho quando falta a nota de um tema. */
const MISSING_SCORE = 50;
/** Cores dos dois polígonos: 1º colocado (verde) e 2º (âmbar). */
const SERIES = [
  { fill: "rgba(16, 185, 129, 0.25)", stroke: "var(--color-emerald)", fallback: "Top 1" },
  { fill: "rgba(245, 158, 11, 0.2)", stroke: "var(--color-primary)", fallback: "Top 2" },
] as const;

/** Ponto no círculo para o eixo i (o primeiro eixo aponta para cima). */
export function radarPoint(i: number, radius: number): [number, number] {
  const angle = i * ((Math.PI * 2) / CRITERIA.length) - Math.PI / 2;
  return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius];
}

export function RadarChart({ results }: { results: ScoredTechnology[] }) {
  const top2 = results.filter((r) => !r.eliminada).slice(0, 2);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width="100%"
      height="100%"
      role="img"
      aria-label={
        top2.length
          ? `Radar comparando ${top2.map((t) => t.nome).join(" e ")} nos temas do screening`
          : "Radar sem tecnologias viáveis para comparar"
      }
    >
      {LEVELS.map((level) => (
        <circle
          key={level}
          cx={CX}
          cy={CY}
          r={MAX_RADIUS * level}
          fill="none"
          className="radar-grid"
          strokeWidth="1"
        />
      ))}

      {CRITERIA.map((dim, i) => {
        const [x, y] = radarPoint(i, MAX_RADIUS);
        const [lx, ly] = radarPoint(i, MAX_RADIUS + 22);
        return (
          <g key={dim.key}>
            <line x1={CX} y1={CY} x2={x} y2={y} className="radar-axis" strokeWidth="1" />
            <text
              x={lx}
              y={ly + 4}
              fontFamily="var(--font-mono)"
              fontSize="9"
              className="radar-label"
              textAnchor="middle"
            >
              {dim.label}
            </text>
          </g>
        );
      })}

      {top2.map((tech, idx) => {
        const series = SERIES[idx] ?? SERIES[0];
        const points = CRITERIA.map(({ key }, i) =>
          radarPoint(i, ((tech.adjustedCriteria[key] ?? MISSING_SCORE) / 100) * MAX_RADIUS).join(","),
        ).join(" ");
        return (
          <polygon
            key={tech.id}
            points={points}
            fill={series.fill}
            stroke={series.stroke}
            strokeWidth="2.5"
          />
        );
      })}

      {/* Legenda */}
      <g transform="translate(15, 380)" fontFamily="var(--font-sans)" fontSize="10">
        <circle cx="5" cy="0" r="4" fill="var(--color-emerald)" />
        <text x="14" y="3" className="radar-legend-text">
          {top2[0]?.nome ?? SERIES[0].fallback}
        </text>
        <circle cx="210" cy="0" r="4" fill="var(--color-primary)" />
        <text x="220" y="3" className="radar-legend-text">
          {top2[1]?.nome ?? SERIES[1].fallback}
        </text>
      </g>
    </svg>
  );
}
