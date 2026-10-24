/**
 * Telemetria do simulador: cargas na haste, vazão, potência e eficiência.
 *
 * Fórmulas simplificadas de engenharia de petróleo, calibradas para os valores de referência
 * (8,5 golpes por minuto e curso de 86"). Valores ilustrativos, para fins didáticos.
 */

import type { AssetId, Scenario } from "./assets";

const REFERENCE_SPM = 8.5;
const REFERENCE_STROKE = 86;

export interface SimulationParams {
  asset: AssetId;
  /** Golpes por minuto. */
  spm: number;
  /** Curso da haste, em polegadas. */
  strokeLength: number;
  scenario: Scenario;
}

/** Textos do HUD sobre o canvas. */
export interface TelemetryText {
  load: string;
  flow: string;
  power: string;
  efficiency: string;
}

/** Arredonda para uma casa decimal. */
const oneDecimal = (value: number) => Math.round(value * 10) / 10;

export class Telemetry {
  /** Carga máxima na haste polida (lbs). */
  pprl = 16420;
  /** Carga mínima na haste polida (lbs). */
  mprl = 4850;
  /** bbl/dia por poço (ou mil m³/dia no gás). */
  vazaoEstimada = 42.5;
  potenciaMotorKw = 24.2;
  pressaoCabecaPsi = 145;
  /** Eficiência volumétrica (%). */
  eficienciaVol = 88.5;

  /** Telemetria já calculada para os parâmetros dados. */
  static for(params: SimulationParams): Telemetry {
    const telemetry = new Telemetry();
    telemetry.update(params);
    return telemetry;
  }

  /** Recalcula os valores para os parâmetros atuais. */
  update({ asset, spm, strokeLength, scenario }: SimulationParams): void {
    const spmFactor = spm / REFERENCE_SPM;
    const strokeFactor = strokeLength / REFERENCE_STROKE;

    if (asset === "mamoeiro") {
      this.pressaoCabecaPsi = Math.round(1150 * strokeFactor);
      this.vazaoEstimada = Math.round(185 * spmFactor); // mil m³/dia
      this.potenciaMotorKw = Math.round(180 * spmFactor);
      this.eficienciaVol = 94.2;
      return;
    }

    // Bombeio mecânico em Quiambina
    let basePPRL = 16400 * strokeFactor * (1 + 0.15 * spmFactor);
    let baseMPRL = 4800 * strokeFactor * (1 - 0.12 * spmFactor);

    if (scenario === "gas_pound") {
      basePPRL *= 0.88;
      baseMPRL *= 0.75;
      this.eficienciaVol = 54;
    } else if (scenario === "parted_rod") {
      // Haste partida: só o peso do trecho superior, sem fluido
      basePPRL = 2200;
      baseMPRL = 2100;
      this.eficienciaVol = 0;
    } else {
      this.eficienciaVol = oneDecimal(88.5 * (1 - (spm - 8) * 0.03));
    }

    this.pprl = Math.round(basePPRL);
    this.mprl = Math.round(baseMPRL);
    this.vazaoEstimada = Math.round(42 * spmFactor * (this.eficienciaVol / 100));
    this.potenciaMotorKw = Math.round(24 * spmFactor);
  }

  /** Textos do HUD para o ativo atual. */
  format(asset: AssetId): TelemetryText {
    const gas = asset === "mamoeiro";
    return {
      load: gas ? `${this.pressaoCabecaPsi} PSI` : `${this.pprl} lbs`,
      flow: gas ? `${this.vazaoEstimada} km³/d` : `${this.vazaoEstimada} bbl/d`,
      power: `${this.potenciaMotorKw} kW`,
      efficiency: `${this.eficienciaVol}%`,
    };
  }
}
