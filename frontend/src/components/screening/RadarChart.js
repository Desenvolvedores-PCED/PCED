/**
 * Gráfico radar (SVG) que compara as duas tecnologias mais bem colocadas nos
 * oito critérios do screening.
 */

import { setHtml } from "../../core/dom.js";
import { html } from "../../core/html.js";
import { CRITERIA } from "./ScreeningModel.js";

const WIDTH = 420;
const HEIGHT = 400;
const CX = WIDTH / 2;
const CY = HEIGHT / 2;
const MAX_RADIUS = 140;
const LEVELS = [0.2, 0.4, 0.6, 0.8, 1.0];
/** Cores dos dois polígonos: 1º colocado (verde) e 2º (âmbar). */
const SERIES = [
  { fill: "rgba(16, 185, 129, 0.25)", stroke: "var(--color-emerald)", fallback: "Top 1" },
  { fill: "rgba(245, 158, 11, 0.2)", stroke: "var(--color-primary)", fallback: "Top 2" },
];

export class RadarChart {
  /** @param {Element | null} container Elemento #screeningRadarSvg. */
  constructor(container) {
    this.container = container;
  }

  /**
   * Ponto no círculo para o eixo i (o primeiro eixo aponta para cima).
   * @param {number} i
   * @param {number} radius
   * @returns {[number, number]}
   */
  static point(i, radius) {
    const angle = i * ((Math.PI * 2) / CRITERIA.length) - Math.PI / 2;
    return [CX + Math.cos(angle) * radius, CY + Math.sin(angle) * radius];
  }

  /**
   * Desenha o radar com as duas primeiras tecnologias do ranking.
   * @param {import("./ScreeningModel.js").ScoredTechnology[]} results
   */
  render(results) {
    if (!this.container) return;
    const top2 = results.filter((r) => !r.eliminada).slice(0, 2); // eliminadas não entram no radar

    const grid = LEVELS.map(
      (level) =>
        html`<circle
          cx="${CX}"
          cy="${CY}"
          r="${MAX_RADIUS * level}"
          fill="none"
          class="radar-grid"
          stroke-width="1"
        />`,
    );

    const axes = CRITERIA.map((dim, i) => {
      const [x, y] = RadarChart.point(i, MAX_RADIUS);
      const [lx, ly] = RadarChart.point(i, MAX_RADIUS + 22);
      return html`
        <line x1="${CX}" y1="${CY}" x2="${x}" y2="${y}" class="radar-axis" stroke-width="1" />
        <text
          x="${lx}"
          y="${ly + 4}"
          font-family="var(--font-mono)"
          font-size="9"
          class="radar-label"
          text-anchor="middle"
          >${dim.label}</text
        >
      `;
    });

    const polygons = top2.map((tech, idx) => {
      const points = CRITERIA.map((dim, i) =>
        RadarChart.point(i, ((tech.adjustedCriteria[dim.key] ?? 50) / 100) * MAX_RADIUS).join(","),
      ).join(" ");
      return html`<polygon
        points="${points}"
        fill="${SERIES[idx].fill}"
        stroke="${SERIES[idx].stroke}"
        stroke-width="2.5"
      />`;
    });

    setHtml(
      this.container,
      html`
        <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" width="100%" height="100%">
          ${grid} ${axes} ${polygons}

          <!-- Legenda -->
          <g transform="translate(15, 380)" font-family="var(--font-sans)" font-size="10">
            <circle cx="5" cy="0" r="4" fill="var(--color-emerald)" />
            <text x="14" y="3" class="radar-legend-text">${top2[0] ? top2[0].nome : SERIES[0].fallback}</text>

            <circle cx="210" cy="0" r="4" fill="var(--color-primary)" />
            <text x="220" y="3" class="radar-legend-text">
              ${top2[1] ? top2[1].nome : SERIES[1].fallback}
            </text>
          </g>
        </svg>
      `,
    );
  }
}
