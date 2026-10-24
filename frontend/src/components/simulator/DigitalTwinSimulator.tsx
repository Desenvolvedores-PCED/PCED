"use client";

/**
 * Simulador RV dos campos base: controles, HUD e o ciclo de vida do canvas.
 *
 *   Scene ............. canvas + laço de animação (src/simulator)
 *   BeamPumpModel ..... bombeio mecânico de Quiambina
 *   GasStationModel ... estação de gás de Fazenda Mamoeiro
 *   DynamometerChart .. carta dinamométrica ao vivo (só no bombeio)
 *   Telemetry ......... cálculos do HUD (src/domain/simulator)
 *
 * O React cuida do estado dos controles e do texto do HUD; o laço de animação lê os valores
 * atuais por uma ref, sem reiniciar a cada mudança. O laço para ao desmontar.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { AuthButton } from "@/components/platform/PlatformButtons";
import {
  ASSETS,
  type AssetId,
  CAMERA_VIEWS,
  type CameraView,
  SCENARIOS,
  SPM_RANGE,
  STROKE_RANGE,
  type Scenario,
  toAssetId,
} from "@/domain/simulator/assets";
import { Telemetry } from "@/domain/simulator/Telemetry";
import { BeamPumpModel } from "@/simulator/BeamPumpModel";
import { DynamometerChart } from "@/simulator/DynamometerChart";
import { GasStationModel } from "@/simulator/GasStationModel";
import { Scene } from "@/simulator/Scene";

interface ButtonGroupProps<T extends string> {
  items: readonly { id: T; label: string; icon?: string }[];
  selected: T;
  onSelect: (id: T) => void;
  className: string;
  label: string;
}

/** Grupo de botões em que só um fica ativo. */
function ButtonGroup<T extends string>({ items, selected, onSelect, className, label }: ButtonGroupProps<T>) {
  return items.map((item) => (
    <button
      key={item.id}
      type="button"
      className={`${className}${item.id === selected ? " active" : ""}`}
      aria-pressed={item.id === selected}
      aria-label={item.icon ? `${label}: ${item.label}` : undefined}
      onClick={() => onSelect(item.id)}
    >
      {item.icon && <span aria-hidden="true">{item.icon} </span>}
      {item.label}
    </button>
  ));
}

function HudMetric({ value, label }: { value: string; label: string }) {
  return (
    <div className="hud-metric-item">
      <span className="hud-metric-val">{value}</span>
      <span className="hud-metric-lbl">{label}</span>
    </div>
  );
}

export function DigitalTwinSimulator({ initialAsset }: { initialAsset: AssetId }) {
  const [asset, setAsset] = useState<AssetId>(initialAsset);
  const [spm, setSpm] = useState<number>(SPM_RANGE.initial);
  const [strokeLength, setStrokeLength] = useState<number>(STROKE_RANGE.initial);
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [camera, setCamera] = useState<CameraView>("perspective");

  const telemetry = useMemo(
    () => Telemetry.for({ asset, spm, strokeLength, scenario }),
    [asset, spm, strokeLength, scenario],
  );
  const hud = telemetry.format(asset);
  const info = ASSETS[asset];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dynamometerRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<DynamometerChart | null>(null);
  // Valores lidos a cada quadro pelo laço de animação
  const live = useRef({ asset, spm, strokeLength, scenario, camera, telemetry });
  useEffect(() => {
    live.current = { asset, spm, strokeLength, scenario, camera, telemetry };
  }, [asset, spm, strokeLength, scenario, camera, telemetry]);

  // Cria a cena uma vez e mantém o laço de animação enquanto o componente existir
  useEffect(() => {
    const canvas = canvasRef.current;
    const dynCanvas = dynamometerRef.current;
    if (!canvas || !dynCanvas) return;

    const scene = new Scene(canvas);
    const chart = new DynamometerChart(dynCanvas);
    chartRef.current = chart;
    const pump = new BeamPumpModel();
    const gasStation = new GasStationModel();
    let crankAngle = 0;

    const resize = () => {
      scene.resize();
      chart.resize();
    };
    resize();
    window.addEventListener("resize", resize);

    scene.start((dt) => {
      const state = live.current;
      // Velocidade angular = SPM × 2π / 60
      crankAngle += ((state.spm * 2 * Math.PI) / 60) * dt;
      if (state.asset === "mamoeiro") {
        gasStation.draw(scene.ctx, scene.width, scene.height, { crankAngle });
      } else {
        pump.draw(scene.ctx, scene.width, scene.height, {
          crankAngle,
          strokeLength: state.strokeLength,
          cameraAngle: state.camera,
        });
        chart.record(crankAngle, state.scenario, state.telemetry);
      }
    });

    return () => {
      scene.stop();
      window.removeEventListener("resize", resize);
      chartRef.current = null;
    };
  }, []);

  // A carta volta a aparecer com o bombeio: recalcula o tamanho do canvas dela
  useEffect(() => {
    if (asset === "quiambina") chartRef.current?.resize();
  }, [asset]);

  const changeScenario = (next: Scenario) => {
    chartRef.current?.clear();
    setScenario(next);
  };

  return (
    <div className="sim-container">
      {/* Viewport do canvas */}
      <div className="sim-viewport-wrapper">
        <div className="sim-hud-top">
          <div className="sim-asset-badge">
            <span className="sim-asset-icon" aria-hidden="true">
              🛢️
            </span>
            <div>
              <div className="sim-asset-title">{info.title}</div>
              <div className="sim-asset-status">
                <span className="sim-status-dot" aria-hidden="true" />
                SIMULAÇÃO OPERACIONAL EM TEMPO REAL
              </div>
            </div>
          </div>

          <div className="sim-camera-tools" role="group" aria-label="Câmera">
            <ButtonGroup
              items={CAMERA_VIEWS}
              selected={camera}
              onSelect={setCamera}
              className="sim-tool-btn"
              label="Câmera"
            />
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="sim-canvas"
          role="img"
          aria-label={`Animação do ativo: ${info.title}`}
        />

        {/* HUD inferior com a telemetria */}
        <div className="sim-hud-bottom">
          <div className="sim-telemetry-hud" aria-live="polite">
            <HudMetric
              value={hud.load}
              label={asset === "mamoeiro" ? "Pressão na Cabeça" : "Carga Máx (PPRL)"}
            />
            <HudMetric value={hud.flow} label="Vazão Estimada" />
            <HudMetric value={hud.power} label="Potência Motor" />
            <HudMetric value={hud.efficiency} label="Eficiência Volumétrica" />
          </div>

          <AuthButton className="btn btn-primary btn-sm sim-vr-btn">
            <span aria-hidden="true">🥽</span> Conectar Oculus / VR
          </AuthButton>
        </div>
      </div>

      {/* Painel lateral de controle */}
      <div className="sim-controls-panel">
        <div className="card-control-section">
          <h4>
            <span aria-hidden="true">🏭</span> Seleção do Campo Base
          </h4>
          <div className="form-group form-group-tight">
            <select
              className="form-control"
              aria-label="Campo base simulado"
              value={asset}
              onChange={(e) => setAsset(toAssetId(e.target.value))}
            >
              {Object.values(ASSETS).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.option}
                </option>
              ))}
            </select>
          </div>
          <p className="sim-asset-description">{info.description}</p>
        </div>

        <div className="card-control-section">
          <h4>
            <span aria-hidden="true">🎛️</span> Parâmetros Operacionais
          </h4>

          <div className="slider-group">
            <div className="slider-header">
              <label className="slider-label" htmlFor="simSpmSlider">
                Velocidade de Bombeio (SPM):
              </label>
              <output htmlFor="simSpmSlider" className="slider-val">
                {spm.toFixed(1)} SPM
              </output>
            </div>
            <input
              id="simSpmSlider"
              type="range"
              className="custom-range"
              min={SPM_RANGE.min}
              max={SPM_RANGE.max}
              step={SPM_RANGE.step}
              value={spm}
              onChange={(e) => setSpm(Number(e.target.value))}
            />
          </div>

          <div className="slider-group">
            <div className="slider-header">
              <label className="slider-label" htmlFor="simStrokeSlider">
                Comprimento de Curso:
              </label>
              <output htmlFor="simStrokeSlider" className="slider-val">
                {strokeLength}&quot;
              </output>
            </div>
            <input
              id="simStrokeSlider"
              type="range"
              className="custom-range"
              min={STROKE_RANGE.min}
              max={STROKE_RANGE.max}
              step={STROKE_RANGE.step}
              value={strokeLength}
              onChange={(e) => setStrokeLength(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Carta dinamométrica (só no bombeio mecânico; o canvas fica montado para o laço) */}
        <div className="card-control-section" hidden={asset === "mamoeiro"}>
          <h4>
            <span aria-hidden="true">📈</span> Carta Dinamométrica (Ao Vivo)
          </h4>
          <div className="dynamometer-box">
            <canvas
              ref={dynamometerRef}
              className="dynamometer-canvas"
              role="img"
              aria-label="Carta dinamométrica: carga na haste em função do curso"
            />
            <div className="dynamometer-legend">
              <span>Eixo X: Curso (Deslocamento)</span>
              <span>Eixo Y: Carga (lbs)</span>
            </div>
          </div>
        </div>

        <div className="card-control-section">
          <h4>
            <span aria-hidden="true">⚠️</span> Injetor de Falhas &amp; Cenários
          </h4>
          <div className="scenario-grid" role="group" aria-label="Cenário de operação">
            <ButtonGroup
              items={SCENARIOS}
              selected={scenario}
              onSelect={changeScenario}
              className="scenario-btn"
              label="Cenário"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
