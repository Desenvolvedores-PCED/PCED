/**
 * Ativos, cenários de falha e câmeras do simulador RV (dados fixos, sem DOM).
 */

export type AssetId = "quiambina" | "mamoeiro";
export type Scenario = "normal" | "gas_pound" | "parted_rod" | "fluid_pound";
export type CameraView = "perspective" | "subsurface";

export interface AssetInfo {
  id: AssetId;
  /** Texto do seletor de ativo. */
  option: string;
  title: string;
  description: string;
}

export const ASSETS: Readonly<Record<AssetId, AssetInfo>> = Object.freeze({
  quiambina: {
    id: "quiambina",
    option: "Quiambina (Óleo — Bombeio Mecânico BM)",
    title: "Quiambina — Bombeio Mecânico C-456D",
    description: "Unidade de bombeio convencional com balancim oscilante, contrapesos e haste polida.",
  },
  mamoeiro: {
    id: "mamoeiro",
    option: "Fazenda Mamoeiro (Gás Natural — Separação)",
    title: "Fazenda Mamoeiro — Estação de Gás Natural",
    description:
      "Estação coletora de gás: manifold de alta pressão, separador bifásico e compressor alternativo.",
  },
});

export const SCENARIOS: readonly { id: Scenario; icon: string; label: string }[] = [
  { id: "normal", icon: "✅", label: "Operação Normal" },
  { id: "gas_pound", icon: "⚡", label: "Efeito de Gás (Gas Pound)" },
  { id: "parted_rod", icon: "❌", label: "Haste Partida" },
  { id: "fluid_pound", icon: "🌊", label: "Batida de Fluido" },
];

export const CAMERA_VIEWS: readonly { id: CameraView; label: string }[] = [
  { id: "perspective", label: "Perspectiva" },
  { id: "subsurface", label: "Subsuperfície" },
];

/** Faixas dos controles (golpes por minuto e curso em polegadas). */
export const SPM_RANGE = { min: 4, max: 14, step: 0.5, initial: 8.5 } as const;
export const STROKE_RANGE = { min: 48, max: 120, step: 2, initial: 86 } as const;

/** Ativo de um parâmetro de URL (?campo=); valores desconhecidos caem no bombeio de Quiambina. */
export function toAssetId(value: unknown): AssetId {
  return value === "mamoeiro" ? "mamoeiro" : "quiambina";
}
