/**
 * Desenho da Unidade de Bombeio Mecânico (cavalo de pau) do Campo de Quiambina.
 *
 * Cinemática simplificada: a manivela gira com ângulo crankAngle; o balancim
 * oscila em função dela, e a cabeça do cavalo sobe e desce a haste polida.
 * Também desenha a carreta de óleo ao fundo e, na câmera "subsurface", um
 * corte do poço até a Formação Sergi.
 */

import type { CameraView } from "@/domain/simulator/assets";

/** Curso de referência (polegadas): as dimensões do desenho escalam a partir dele. */
const REFERENCE_STROKE = 86;

export interface BeamPumpState {
  /** Ângulo da manivela (rad). */
  crankAngle: number;
  /** Curso da haste (polegadas). */
  strokeLength: number;
  cameraAngle: CameraView;
}

export class BeamPumpModel {
  /** Desenha a cena completa num canvas de w × h pixels. */
  draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    { crankAngle, strokeLength, cameraAngle }: BeamPumpState,
  ): void {
    const strokeScale = strokeLength / REFERENCE_STROKE;
    ctx.clearRect(0, 0, w, h);

    // Céu ao entardecer
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, "#080c16");
    skyGrad.addColorStop(0.7, "#111a2d");
    skyGrad.addColorStop(1, "#18263d");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Solo do pad de produção
    const groundY = h * 0.78;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, groundY, w, h - groundY);

    ctx.strokeStyle = "rgba(245, 158, 11, 0.4)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    // Grade de perspectiva
    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + 30, h);
      ctx.stroke();
    }

    // Torre (Samson Post), estrutura em A
    const samsonX = w * 0.45;
    const samsonTopY = groundY - h * 0.38;
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(samsonX - 50, groundY);
    ctx.lineTo(samsonX, samsonTopY);
    ctx.lineTo(samsonX + 50, groundY);
    ctx.stroke();

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(samsonX - 25, groundY - (groundY - samsonTopY) * 0.5);
    ctx.lineTo(samsonX + 25, groundY - (groundY - samsonTopY) * 0.5);
    ctx.stroke();

    // Mancal principal (saddle bearing)
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(samsonX, samsonTopY, 10, 0, Math.PI * 2);
    ctx.fill();

    // Redutor e manivela
    const crankX = samsonX + 130;
    const crankY = groundY - 50;
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.fillRect(crankX - 35, crankY - 20, 70, 70);
    ctx.strokeRect(crankX - 35, crankY - 20, 70, 70);

    const crankRadius = 45 * strokeScale;
    const pinX = crankX + Math.cos(crankAngle) * crankRadius;
    const pinY = crankY + Math.sin(crankAngle) * crankRadius;

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(crankX, crankY);
    ctx.lineTo(pinX, pinY);
    ctx.stroke();

    // Contrapeso giratório
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(crankX, crankY);
    ctx.rotate(crankAngle);
    ctx.fillRect(-20, -15, 60, 30);
    ctx.strokeRect(-20, -15, 60, 30);
    ctx.restore();

    // Balancim (walking beam): oscila em função do ângulo da manivela
    const beamRearLength = 130;
    const beamFrontLength = 170;
    const maxBeamAngle = 0.22 * strokeScale;
    const beamAngle = Math.sin(crankAngle) * maxBeamAngle;

    const rearX = samsonX + Math.cos(beamAngle) * beamRearLength;
    const rearY = samsonTopY + Math.sin(beamAngle) * beamRearLength;
    const frontX = samsonX - Math.cos(beamAngle) * beamFrontLength;
    const frontY = samsonTopY - Math.sin(beamAngle) * beamFrontLength;

    // Biela (pitman arm): pino da manivela até a traseira do balancim
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(pinX, pinY);
    ctx.lineTo(rearX, rearY);
    ctx.stroke();

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rearX, rearY);
    ctx.lineTo(frontX, frontY);
    ctx.stroke();

    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(rearX, rearY);
    ctx.lineTo(frontX, frontY);
    ctx.stroke();

    // Cabeça do cavalo (horsehead)
    ctx.save();
    ctx.translate(frontX, frontY);
    ctx.rotate(beamAngle);
    ctx.fillStyle = "#d97706";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 48, Math.PI * 0.85, Math.PI * 1.5, false);
    ctx.lineTo(-44, 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cabeça do poço (árvore de natal e stuffing box)
    const wellheadX = frontX - 35;
    const horseheadEdgeY = frontY + 30;
    const stuffingBoxY = groundY - 60;

    ctx.fillStyle = "#334155";
    ctx.fillRect(wellheadX - 18, stuffingBoxY, 36, 60);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.strokeRect(wellheadX - 18, stuffingBoxY, 36, 60);

    // Válvulas laterais
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(wellheadX + 18, stuffingBoxY + 15, 25, 8);
    ctx.fillRect(wellheadX - 43, stuffingBoxY + 15, 25, 8);

    // Manômetro
    ctx.beginPath();
    ctx.arc(wellheadX + 46, stuffingBoxY + 19, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#000";
    ctx.stroke();

    // Haste polida
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wellheadX, horseheadEdgeY);
    ctx.lineTo(wellheadX, stuffingBoxY + 30);
    ctx.stroke();

    // Cabo de aço (bridle)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wellheadX - 6, horseheadEdgeY - 10);
    ctx.lineTo(wellheadX - 6, horseheadEdgeY + 15);
    ctx.moveTo(wellheadX + 6, horseheadEdgeY - 10);
    ctx.lineTo(wellheadX + 6, horseheadEdgeY + 15);
    ctx.stroke();

    this.drawTankTruck(ctx, w * 0.78, groundY - 45);

    if (cameraAngle === "subsurface") {
      this.drawSubsurface(ctx, wellheadX, groundY, h, crankAngle);
    }
  }

  /** Carreta de óleo ao fundo. */
  private drawTankTruck(ctx: CanvasRenderingContext2D, truckX: number, truckY: number): void {
    // Cavalo mecânico e janela
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(truckX + 70, truckY - 20, 45, 45);
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(truckX + 90, truckY - 15, 20, 18);

    // Tanque
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.roundRect(truckX - 40, truckY - 25, 105, 40, 15);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 9px sans-serif";
    ctx.fillText("PETRÓLEO CRU", truckX - 25, truckY);

    // Rodas
    ctx.fillStyle = "#0f172a";
    [truckX - 25, truckX - 5, truckX + 50, truckX + 80, truckX + 100].forEach((rx) => {
      ctx.beginPath();
      ctx.arc(rx, truckY + 22, 9, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** Corte da subsuperfície: revestimento, coluna de hastes, bomba de fundo e reservatório. */
  private drawSubsurface(
    ctx: CanvasRenderingContext2D,
    wellX: number,
    groundY: number,
    h: number,
    crankAngle: number,
  ): void {
    ctx.fillStyle = "rgba(10, 14, 23, 0.88)";
    ctx.fillRect(wellX - 100, groundY + 10, 200, h - groundY - 20);
    // O canvas não entende var(--...): a borda usa a mesma cor que o código antigo
    // acabava desenhando (a última cor de traço válida, a do tanque da carreta).
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    ctx.strokeRect(wellX - 100, groundY + 10, 200, h - groundY - 20);

    // Tubing e casing
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wellX, groundY);
    ctx.lineTo(wellX, h - 30);
    ctx.stroke();

    // Coluna de hastes interna
    const strokePos = Math.sin(crankAngle) * 15;
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wellX, groundY);
    ctx.lineTo(wellX, h - 45 + strokePos);
    ctx.stroke();

    // Bomba de fundo
    ctx.fillStyle = "#10b981";
    ctx.fillRect(wellX - 8, h - 50 + strokePos, 16, 25);

    // Arenito Sergi
    ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
    ctx.fillRect(wellX - 90, h - 70, 180, 50);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "10px monospace";
    ctx.fillText("Fm. Sergi (1420m)", wellX - 70, h - 55);
  }
}
