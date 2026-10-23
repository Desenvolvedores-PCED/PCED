/**
 * Desenho da estação de gás natural de Fazenda Mamoeiro: manifold de alta
 * pressão, separadores bifásicos, compressor alternativo e flare.
 * Os pistões do compressor pulsam com o ângulo da animação.
 */

export class GasStationModel {
  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} w
   * @param {number} h
   * @param {{ crankAngle: number }} state
   */
  draw(ctx, w, h, { crankAngle }) {
    ctx.clearRect(0, 0, w, h);

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0b1528");
    sky.addColorStop(1, "#1e293b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const groundY = h * 0.75;
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, groundY, w, h - groundY);

    // Manifold de gás de alta pressão com quatro válvulas
    const manifoldX = w * 0.25;
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(manifoldX, groundY - 40, 180, 12);
    for (let i = 0; i < 4; i++) {
      const vx = manifoldX + 25 + i * 40;
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(vx, groundY - 70, 10, 30);
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(vx + 5, groundY - 72, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vasos separadores verticais bifásicos
    const sepX = w * 0.55;
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.roundRect(sepX, groundY - 190, 50, 180, 15);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(sepX + 70, groundY - 190, 50, 180, 15);
    ctx.fill();
    ctx.stroke();

    // Tubulação do manifold até o separador
    ctx.strokeStyle = "#eab308";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(manifoldX + 180, groundY - 34);
    ctx.lineTo(sepX, groundY - 100);
    ctx.stroke();

    // Skid de compressores alternativos
    const compX = w * 0.78;
    ctx.fillStyle = "#d97706";
    ctx.fillRect(compX, groundY - 75, 120, 70);
    ctx.strokeStyle = "#f59e0b";
    ctx.strokeRect(compX, groundY - 75, 120, 70);

    // Pulsação dos pistões
    const pulse = (Math.sin(crankAngle * 2) + 1) * 3;
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(compX + 30, groundY - 60 - pulse, 60, 25);

    // Flare ao fundo, com chama de vigília tremulando
    const flareX = w * 0.12;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(flareX, groundY);
    ctx.lineTo(flareX, groundY - 240);
    ctx.stroke();

    ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
    ctx.beginPath();
    ctx.arc(flareX, groundY - 245, 8 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}
