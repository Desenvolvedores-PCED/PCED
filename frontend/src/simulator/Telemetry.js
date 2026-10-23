/**
 * Telemetria do simulador: cargas na haste, vazão, potência e eficiência.
 *
 * Fórmulas simplificadas de engenharia de petróleo, calibradas para os valores
 * de referência (8,5 golpes por minuto e curso de 86"). O HUD sobre o canvas
 * mostra os valores formatados.
 */

const REFERENCE_SPM = 8.5;
const REFERENCE_STROKE = 86;

/**
 * @typedef {object} SimulationParams
 * @property {"quiambina" | "mamoeiro"} asset
 * @property {number} spm           Golpes por minuto.
 * @property {number} strokeLength  Curso da haste, em polegadas.
 * @property {string} scenario      "normal" | "gas_pound" | "parted_rod" | "fluid_pound".
 */

export class Telemetry {
  constructor() {
    this.pprl = 16420; // carga máxima na haste polida (lbs)
    this.mprl = 4850; // carga mínima na haste polida (lbs)
    this.vazaoEstimada = 42.5; // bbl/dia por poço (ou mil m³/dia no gás)
    this.potenciaMotorKw = 24.2;
    this.pressaoCabecaPsi = 145;
    /** @type {number | string} */
    this.eficienciaVol = 88.5; // %
  }

  /**
   * Recalcula os valores para os parâmetros atuais.
   * @param {SimulationParams} params
   */
  update({ asset, spm, strokeLength, scenario }) {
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
      this.eficienciaVol = 54.0;
    } else if (scenario === "parted_rod") {
      // Haste partida: só o peso do trecho superior, sem fluido
      basePPRL = 2200;
      baseMPRL = 2100;
      this.eficienciaVol = 0.0;
    } else {
      this.eficienciaVol = (88.5 * (1 - (spm - 8) * 0.03)).toFixed(1);
    }

    this.pprl = Math.round(basePPRL);
    this.mprl = Math.round(baseMPRL);
    this.vazaoEstimada = Math.round(42 * spmFactor * (this.eficienciaVol / 100));
    this.potenciaMotorKw = Math.round(24 * spmFactor);
  }

  /**
   * Textos do HUD para o ativo atual.
   * @param {"quiambina" | "mamoeiro"} asset
   * @returns {{ load: string, flow: string, power: string, efficiency: string }}
   */
  format(asset) {
    const gas = asset === "mamoeiro";
    return {
      load: gas ? `${this.pressaoCabecaPsi} PSI` : `${this.pprl} lbs`,
      flow: gas ? `${this.vazaoEstimada} km³/d` : `${this.vazaoEstimada} bbl/d`,
      power: `${this.potenciaMotorKw} kW`,
      efficiency: `${this.eficienciaVol}%`,
    };
  }

  /**
   * Escreve os valores nos elementos do HUD (#hudPprl, #hudVazao, #hudPower, #hudEfficiency).
   * @param {"quiambina" | "mamoeiro"} asset
   * @param {ParentNode} [scope=document]
   */
  renderHud(asset, scope = document) {
    const text = this.format(asset);
    const set = (id, value) => {
      const el = scope.querySelector(`#${id}`);
      if (el) el.textContent = value;
    };
    set("hudPprl", text.load);
    set("hudVazao", text.flow);
    set("hudPower", text.power);
    set("hudEfficiency", text.efficiency);
  }
}
