"use client";

/**
 * Simulador RV dos campos base: campo simulado em 3D, controles e HUD.
 *
 *   Unity WebGL ....... campo simulado em 3D (iframe do Unity Play, lib/unity.ts)
 *   DynamometerChart .. carta dinamométrica ao vivo (só no bombeio)
 *   Telemetry ......... cálculos do HUD (src/domain/simulator)
 *
 * O React cuida do estado dos controles e do texto do HUD; o laço de animação da carta lê
 * os valores atuais por uma ref, sem reiniciar a cada mudança. O laço para ao desmontar.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { AuthButton } from "@/components/platform/PlatformButtons";
import {
  ASSETS,
  type AssetId,
  SCENARIOS,
  SPM_RANGE,
  STROKE_RANGE,
  type Scenario,
  toAssetId,
} from "@/domain/simulator/assets";
import { Telemetry } from "@/domain/simulator/Telemetry";
import { DynamometerChart } from "@/simulator/DynamometerChart";
import { UNITY_GAME_URL } from "@/lib/unity";
import { trackActivity } from "@/services/activityTracker";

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

  // Abrir o simulador conta como atividade prática da Área do aluno (só com cadastro)
  useEffect(() => {
    trackActivity("simulador-rv");
  }, []);

  const telemetry = useMemo(
    () => Telemetry.for({ asset, spm, strokeLength, scenario }),
    [asset, spm, strokeLength, scenario],
  );
  const hud = telemetry.format(asset);
  const info = ASSETS[asset];

  const gameRef = useRef<HTMLIFrameElement>(null);
  const dynamometerRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<DynamometerChart | null>(null);
  // Valores lidos a cada quadro pelo laço de animação
  const live = useRef({ asset, spm, scenario, telemetry });
  useEffect(() => {
    live.current = { asset, spm, scenario, telemetry };
  }, [asset, spm, scenario, telemetry]);

  // Laço de animação da carta dinamométrica enquanto o componente existir
  useEffect(() => {
    const dynCanvas = dynamometerRef.current;
    if (!dynCanvas) return;

    const chart = new DynamometerChart(dynCanvas);
    chartRef.current = chart;
    let crankAngle = 0;
    let last = performance.now();
    let frame = 0;

    const resize = () => chart.resize();
    resize();
    window.addEventListener("resize", resize);

    const tick = (now: number) => {
      const state = live.current;
      const dt = (now - last) / 1000;
      last = now;
      // Velocidade angular = SPM × 2π / 60
      crankAngle += ((state.spm * 2 * Math.PI) / 60) * dt;
      if (state.asset === "quiambina") chart.record(crankAngle, state.scenario, state.telemetry);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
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
      {/* Viewport do campo simulado */}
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

          <div className="sim-camera-tools">
            <button
              type="button"
              className="sim-tool-btn"
              onClick={() => void gameRef.current?.requestFullscreen?.()}
            >
              <span aria-hidden="true">⛶ </span>Tela cheia
            </button>
          </div>
        </div>

        {/* Mesmo iframe nos dois campos: trocar o campo não recarrega o jogo */}
        <iframe
          ref={gameRef}
          className="sim-game-frame"
          src={UNITY_GAME_URL}
          title={`Campo simulado em 3D — ${info.title}`}
          allow="fullscreen; autoplay; gamepad"
          allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups"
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
