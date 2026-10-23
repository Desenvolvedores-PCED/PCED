/**
 * Cena 2D em <canvas> com laço de animação.
 *
 * Ajusta a resolução do canvas à tela (inclusive telas de alta densidade) e
 * chama onFrame(dt) a cada quadro, com o tempo decorrido em segundos.
 */

export class Scene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ fallbackWidth?: number, fallbackHeight?: number }} [options]
   *   Tamanho usado quando o canvas ainda não tem dimensões na página.
   */
  constructor(canvas, { fallbackWidth = 800, fallbackHeight = 500 } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.fallbackWidth = fallbackWidth;
    this.fallbackHeight = fallbackHeight;
    this.running = false;
    this.frame = 0;
    this.lastTime = performance.now();
    /** @type {(dt: number) => void} */
    this.onFrame = () => {};
    this.tick = this.tick.bind(this);
  }

  /** @returns {number} Largura em pixels do canvas. */
  get width() {
    return this.canvas.width;
  }

  /** @returns {number} Altura em pixels do canvas. */
  get height() {
    return this.canvas.height;
  }

  /** Iguala a resolução interna ao tamanho exibido × densidade de pixels. */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio || this.fallbackWidth;
    this.canvas.height = rect.height * window.devicePixelRatio || this.fallbackHeight;
  }

  /**
   * Começa o laço de animação.
   * @param {(dt: number) => void} onFrame
   */
  start(onFrame) {
    this.onFrame = onFrame;
    this.running = true;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Para o laço de animação. */
  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** Um quadro: calcula o tempo decorrido e desenha. */
  tick() {
    if (!this.running) return;
    const now = performance.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.onFrame(dt);
    this.frame = requestAnimationFrame(this.tick);
  }
}
