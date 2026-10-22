/**
 * Simulador RV dos campos base (rv.html): orquestra a cena, os modelos, a
 * carta dinamométrica, a telemetria e os controles da página.
 *
 *   Scene ............. canvas + laço de animação
 *   BeamPumpModel ..... bombeio mecânico de Quiambina
 *   GasStationModel ... estação de gás de Fazenda Mamoeiro
 *   DynamometerChart .. carta dinamométrica ao vivo (só no bombeio)
 *   Telemetry ......... cálculos e HUD
 */

import { Component } from "../core/Component.js";
import { BeamPumpModel } from "./BeamPumpModel.js";
import { DynamometerChart } from "./DynamometerChart.js";
import { GasStationModel } from "./GasStationModel.js";
import { Scene } from "./Scene.js";
import { Telemetry } from "./Telemetry.js";

/** Textos de cada ativo no painel. */
const ASSETS = {
  quiambina: {
    title: "Quiambina — Bombeio Mecânico C-456D",
    description: "Unidade de bombeio convencional com balancim oscilante, contrapesos e haste polida.",
  },
  mamoeiro: {
    title: "Fazenda Mamoeiro — Estação de Gás Natural",
    description:
      "Estação coletora de gás: manifold de alta pressão, separador bifásico e compressor alternativo.",
  },
};

export class DigitalTwinSimulator extends Component {
  /** @param {ParentNode} [scope=document] Página do simulador. */
  constructor(scope = document) {
    super(scope instanceof Document ? scope.documentElement : scope);
    /** @type {"quiambina" | "mamoeiro"} */
    this.asset = "quiambina";
    this.spm = 8.5; // golpes por minuto
    this.strokeLength = 86; // polegadas
    this.crankAngle = 0; // radianos
    this.scenario = "normal"; // normal, gas_pound, parted_rod, fluid_pound
    this.cameraAngle = "perspective"; // perspective, subsurface
    this.telemetry = new Telemetry();
    this.pump = new BeamPumpModel();
    this.gasStation = new GasStationModel();
  }

  onMount() {
    const canvas = this.find("#pcedSimCanvas");
    if (!canvas) return;
    this.scene = new Scene(canvas);
    this.dynamometer = new DynamometerChart(this.find("#dynamometerCanvas"));

    this.resize();
    this.listen(window, "resize", () => this.resize());
    this.bindControls();
    this.scene.start((dt) => this.frame(dt));
  }

  onUnmount() {
    this.scene?.stop();
  }

  resize() {
    this.scene.resize();
    this.dynamometer.resize();
  }

  /** Sliders, cenários de falha, câmera e seletor de ativo. */
  bindControls() {
    const spmSlider = this.find("#simSpmSlider");
    const spmVal = this.find("#simSpmValue");
    this.listen(spmSlider, "input", () => {
      this.spm = parseFloat(spmSlider.value);
      if (spmVal) spmVal.textContent = `${this.spm.toFixed(1)} SPM`;
      this.updateTelemetry();
    });

    const strokeSlider = this.find("#simStrokeSlider");
    const strokeVal = this.find("#simStrokeValue");
    this.listen(strokeSlider, "input", () => {
      this.strokeLength = parseInt(strokeSlider.value, 10);
      if (strokeVal) strokeVal.textContent = `${this.strokeLength}"`;
      this.updateTelemetry();
    });

    this.bindButtonGroup(".scenario-btn[data-scenario]", (btn) => {
      this.scenario = btn.dataset.scenario;
      this.dynamometer.clear();
      this.updateTelemetry();
    });
    this.bindButtonGroup(".sim-tool-btn[data-view]", (btn) => {
      this.cameraAngle = btn.dataset.view;
    });

    const assetSelect = this.find("#simAssetSelect");
    this.listen(assetSelect, "change", () => this.loadAsset(assetSelect.value));
  }

  /**
   * Grupo de botões em que só um fica ativo.
   * @param {string} selector
   * @param {(btn: HTMLElement) => void} onSelect
   */
  bindButtonGroup(selector, onSelect) {
    const buttons = this.findAll(selector);
    buttons.forEach((btn) =>
      this.listen(btn, "click", () => {
        buttons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        onSelect(btn);
      }),
    );
  }

  /**
   * Troca o ativo exibido (também usado pelo parâmetro ?campo= da URL).
   * Valores desconhecidos caem no bombeio mecânico de Quiambina.
   * @param {string} assetId
   */
  loadAsset(assetId) {
    this.asset = assetId === "mamoeiro" ? "mamoeiro" : "quiambina";
    const info = ASSETS[this.asset];

    const title = this.find("#simAssetTitle");
    const desc = this.find("#simAssetDescription");
    const dynContainer = this.find("#dynamometerContainer");
    if (title) title.textContent = info.title;
    if (desc) desc.textContent = info.description;
    if (dynContainer) dynContainer.style.display = this.asset === "mamoeiro" ? "none" : "block";

    const select = this.find("#simAssetSelect");
    if (select) select.value = this.asset;

    this.updateTelemetry();
  }

  /** Recalcula a telemetria e atualiza o HUD. */
  updateTelemetry() {
    this.telemetry.update({
      asset: this.asset,
      spm: this.spm,
      strokeLength: this.strokeLength,
      scenario: this.scenario,
    });
    this.telemetry.renderHud(this.asset, this.root);
  }

  /**
   * Um quadro da animação: gira a manivela e desenha o ativo atual.
   * @param {number} dt Segundos desde o quadro anterior.
   */
  frame(dt) {
    // Velocidade angular = SPM × 2π / 60
    this.crankAngle += ((this.spm * 2 * Math.PI) / 60) * dt;
    const { ctx, width, height } = this.scene;

    if (this.asset === "mamoeiro") {
      this.gasStation.draw(ctx, width, height, { crankAngle: this.crankAngle });
    } else {
      this.pump.draw(ctx, width, height, {
        crankAngle: this.crankAngle,
        strokeLength: this.strokeLength,
        cameraAngle: this.cameraAngle,
      });
      this.dynamometer.record(this.crankAngle, this.scenario, this.telemetry);
    }
  }
}
