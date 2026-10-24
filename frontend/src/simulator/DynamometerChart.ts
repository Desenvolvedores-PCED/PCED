/**
 * Carta dinamométrica de superfície ao vivo: carga na haste (eixo Y) contra a posição no
 * curso (eixo X).
 *
 * Guarda os últimos pontos e desenha o laço num canvas pequeno. A curva vem de
 * dynamometerSample (domínio); aqui só fica o desenho.
 */

import type { Scenario } from "@/domain/simulator/assets";
import { type RodLoads, dynamometerSample } from "@/domain/simulator/dynamometer";

const MAX_POINTS = 80;
const MIN_LOAD = 1000;
const MAX_LOAD = 20000;

interface Point {
  x: number;
  y: number;
}

export class DynamometerChart {
  private readonly ctx: CanvasRenderingContext2D | null;
  private points: Point[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d");
  }

  /** Iguala a resolução interna ao tamanho exibido × densidade de pixels. */
  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio || 300;
    this.canvas.height = rect.height * window.devicePixelRatio || 140;
  }

  /** Apaga o laço (ao trocar de cenário). */
  clear(): void {
    this.points = [];
  }

  /** Acrescenta o ponto atual e redesenha a carta. */
  record(crankAngle: number, scenario: Scenario, loads: RodLoads): void {
    if (!this.ctx) return;
    const { position, load } = dynamometerSample(crankAngle, scenario, loads);
    this.points.push({ x: position, y: load });
    if (this.points.length > MAX_POINTS) this.points.shift();
    this.draw(this.ctx, scenario);
  }

  /** Desenha eixos, rótulos, o laço (âmbar na operação normal, vermelho nas falhas) e o ponto atual. */
  private draw(ctx: CanvasRenderingContext2D, scenario: Scenario): void {
    const dw = this.canvas.width;
    const dh = this.canvas.height;
    ctx.clearRect(0, 0, dw, dh);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1;
    ctx.strokeRect(25, 10, dw - 40, dh - 30);

    ctx.beginPath();
    ctx.moveTo(25, dh / 2);
    ctx.lineTo(dw - 15, dh / 2);
    ctx.stroke();

    ctx.fillStyle = "#64748b";
    ctx.font = "8px monospace";
    ctx.fillText("CARGA", 2, 14);
    ctx.fillText("CURSO", dw - 35, dh - 6);

    const last = this.points.at(-1);
    if (this.points.length <= 2 || !last) return;

    const toCanvas = (pt: Point): [number, number] => {
      const normY = (pt.y - MIN_LOAD) / (MAX_LOAD - MIN_LOAD);
      return [25 + pt.x * (dw - 45), dh - 25 - normY * (dh - 40)];
    };

    ctx.strokeStyle = scenario === "normal" ? "#f59e0b" : "#ef4444";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    this.points.forEach((pt, idx) => {
      const [px, py] = toCanvas(pt);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Ponto atual
    const [curX, curY] = toCanvas(last);
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
