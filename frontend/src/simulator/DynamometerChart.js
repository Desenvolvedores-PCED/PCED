/**
 * Carta dinamométrica de superfície ao vivo: carga na haste (eixo Y) contra a
 * posição no curso (eixo X).
 *
 * Guarda os últimos pontos e desenha o laço num canvas pequeno. O formato do
 * laço muda conforme o cenário de falha injetado (operação normal, efeito de
 * gás, haste partida).
 */

const MAX_POINTS = 80;
const MIN_LOAD = 1000;
const MAX_LOAD = 20000;

export class DynamometerChart {
  /** @param {HTMLCanvasElement | null} canvas Elemento #dynamometerCanvas. */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    /** @type {Array<{ x: number, y: number }>} */
    this.points = [];
  }

  /** Iguala a resolução interna ao tamanho exibido × densidade de pixels. */
  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio || 300;
    this.canvas.height = rect.height * window.devicePixelRatio || 140;
  }

  /** Apaga o laço (ao trocar de cenário). */
  clear() {
    this.points = [];
  }

  /**
   * Carga teórica na haste num ponto do ciclo.
   * @param {number} crankAngle Ângulo da manivela (rad).
   * @param {string} scenario
   * @param {{ pprl: number, mprl: number }} loads Cargas máxima e mínima.
   * @returns {{ position: number, load: number }} position: 0 = ponto morto inferior, 1 = superior.
   */
  static sample(crankAngle, scenario, { pprl, mprl }) {
    const position = (Math.sin(crankAngle - Math.PI / 2) + 1) / 2;
    const isUpstroke = Math.cos(crankAngle - Math.PI / 2) > 0;
    let load = 0;

    if (scenario === "normal") {
      // Curso ascendente carrega o fluido; o descendente alivia
      load = isUpstroke
        ? mprl + (pprl - mprl) * Math.sin(position * Math.PI * 0.85 + 0.15)
        : mprl + (pprl - mprl) * 0.18 * Math.sin(position * Math.PI);
    } else if (scenario === "gas_pound") {
      // Gás livre na bomba atrasa a tomada de carga no curso ascendente
      if (isUpstroke) {
        load = position < 0.45 ? mprl + 600 : mprl + (pprl - mprl) * Math.sin((position - 0.4) * Math.PI);
      } else {
        load = mprl + 400;
      }
    } else if (scenario === "parted_rod") {
      // Haste partida: só o peso morto do trecho superior
      load = 2150 + Math.sin(position * Math.PI) * 150;
    }
    // Outros cenários (ex.: batida de fluido) ainda não têm modelo: carga 0
    return { position, load };
  }

  /**
   * Acrescenta o ponto atual e redesenha a carta.
   * @param {number} crankAngle
   * @param {string} scenario
   * @param {{ pprl: number, mprl: number }} loads
   */
  record(crankAngle, scenario, loads) {
    if (!this.ctx) return;
    const { position, load } = DynamometerChart.sample(crankAngle, scenario, loads);
    this.points.push({ x: position, y: load });
    if (this.points.length > MAX_POINTS) this.points.shift();
    this.draw(scenario);
  }

  /**
   * Desenha eixos, rótulos, o laço e o ponto atual.
   * @param {string} scenario Laço âmbar na operação normal, vermelho nas falhas.
   */
  draw(scenario) {
    const ctx = this.ctx;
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

    if (this.points.length <= 2) return;

    const toCanvas = (pt) => {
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
    const [curX, curY] = toCanvas(this.points[this.points.length - 1]);
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(curX, curY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
