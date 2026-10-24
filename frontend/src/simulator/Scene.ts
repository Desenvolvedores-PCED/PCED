/**
 * Cena 2D em <canvas> com laço de animação.
 *
 * Ajusta a resolução do canvas à tela (inclusive telas de alta densidade) e chama
 * onFrame(dt) a cada quadro, com o tempo decorrido em segundos.
 */

export class Scene {
  readonly ctx: CanvasRenderingContext2D;
  private running = false;
  private frame = 0;
  private lastTime = 0;
  private onFrame: (dt: number) => void = () => {};

  /**
   * @param canvas canvas da cena
   * @param fallbackWidth tamanho usado quando o canvas ainda não tem dimensões na página
   */
  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly fallbackWidth = 800,
    private readonly fallbackHeight = 500,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D indisponível neste navegador.");
    this.ctx = ctx;
  }

  get width(): number {
    return this.canvas.width;
  }

  get height(): number {
    return this.canvas.height;
  }

  /** Iguala a resolução interna ao tamanho exibido × densidade de pixels. */
  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * window.devicePixelRatio || this.fallbackWidth;
    this.canvas.height = rect.height * window.devicePixelRatio || this.fallbackHeight;
  }

  /** Começa o laço de animação. */
  start(onFrame: (dt: number) => void): void {
    this.onFrame = onFrame;
    this.running = true;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Para o laço de animação. */
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** Um quadro: calcula o tempo decorrido e desenha. */
  private readonly tick = (): void => {
    if (!this.running) return;
    const now = performance.now();
    const dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.onFrame(dt);
    this.frame = requestAnimationFrame(this.tick);
  };
}
