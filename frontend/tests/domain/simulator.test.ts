/**
 * Simulador RV (domínio): telemetria do HUD, curva da carta dinamométrica e escolha do ativo
 * pelo parâmetro ?campo=.
 */

import { toAssetId } from "@/domain/simulator/assets";
import { dynamometerSample } from "@/domain/simulator/dynamometer";
import { Telemetry } from "@/domain/simulator/Telemetry";

const base = { asset: "quiambina" as const, spm: 8.5, strokeLength: 86, scenario: "normal" as const };

describe("Telemetry", () => {
  it("nos valores de referência, eficiência de ~87% e cargas coerentes", () => {
    const t = Telemetry.for(base);
    expect(t.eficienciaVol).toBe(87.2);
    expect(t.pprl).toBeGreaterThan(t.mprl);
    expect(t.format("quiambina")).toEqual({
      load: `${t.pprl} lbs`,
      flow: `${t.vazaoEstimada} bbl/d`,
      power: "24 kW",
      efficiency: "87.2%",
    });
  });

  it("haste partida: só o peso morto e nenhuma vazão", () => {
    const t = Telemetry.for({ ...base, scenario: "parted_rod" });
    expect([t.pprl, t.mprl, t.vazaoEstimada, t.eficienciaVol]).toEqual([2200, 2100, 0, 0]);
  });

  it("efeito de gás derruba a eficiência", () => {
    expect(Telemetry.for({ ...base, scenario: "gas_pound" }).eficienciaVol).toBe(54);
  });

  it("estação de gás usa pressão e vazão em mil m³/dia", () => {
    const t = Telemetry.for({ ...base, asset: "mamoeiro" });
    expect(t.format("mamoeiro")).toEqual({
      load: "1150 PSI",
      flow: "185 km³/d",
      power: "180 kW",
      efficiency: "94.2%",
    });
  });

  it("mais golpes por minuto aumentam a potência", () => {
    expect(Telemetry.for({ ...base, spm: 14 }).potenciaMotorKw).toBeGreaterThan(
      Telemetry.for(base).potenciaMotorKw,
    );
  });
});

describe("dynamometerSample", () => {
  const loads = { pprl: 18000, mprl: 4000 };

  it("posição vai de 0 (ponto morto inferior) a 1 (superior)", () => {
    expect(dynamometerSample(0, "normal", loads).position).toBeCloseTo(0);
    expect(dynamometerSample(Math.PI, "normal", loads).position).toBeCloseTo(1);
  });

  it("na operação normal a carga fica entre a mínima e a máxima", () => {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.3) {
      const { load } = dynamometerSample(angle, "normal", loads);
      expect(load).toBeGreaterThanOrEqual(loads.mprl);
      expect(load).toBeLessThanOrEqual(loads.pprl);
    }
  });

  it("haste partida fica perto do peso morto", () => {
    const { load } = dynamometerSample(1, "parted_rod", loads);
    expect(load).toBeGreaterThanOrEqual(2150);
    expect(load).toBeLessThanOrEqual(2300);
  });
});

describe("toAssetId", () => {
  it("aceita só os ativos conhecidos", () => {
    expect(toAssetId("mamoeiro")).toBe("mamoeiro");
    expect(toAssetId("quiambina")).toBe("quiambina");
    expect(toAssetId("<script>")).toBe("quiambina");
    expect(toAssetId(undefined)).toBe("quiambina");
  });
});
