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

export interface FieldTechnicalInfo {
  id: AssetId;
  fieldName: string;
  fluidType: string;
  method: string;
  operator: string;
  municipality: string;
  formations: string;
  status: string;
  activeWells: number;
  averageProduction: string;
  gasPressureOrDepth: string;
}

export const FIELD_TECHNICAL_INFO: Record<AssetId, FieldTechnicalInfo> = {
  quiambina: {
    id: "quiambina",
    fieldName: "Campo de Quiambina",
    fluidType: "Óleo Leve / Médio (28° API)",
    method: "Bombeio Mecânico Convencional (BM C-456D)",
    operator: "Origem Energia (Concessionária)",
    municipality: "Alagoinhas e Catu / BA",
    formations: "Formação Candeias / Ilhas",
    status: "Campo Maduro em Produção Ativa",
    activeWells: 14,
    averageProduction: "185 bbl/dia",
    gasPressureOrDepth: "Profundidade Média: 1.420 m",
  },
  mamoeiro: {
    id: "mamoeiro",
    fieldName: "Fazenda Mamoeiro",
    fluidType: "Gás Natural Não-Associado",
    method: "Estação de Coleta, Separação & Compressão",
    operator: "Origem Energia / Interligação Bahiagás",
    municipality: "Alagoinhas / BA",
    formations: "Formação Sergi / Água Grande",
    status: "Ativo de Gás em Operação",
    activeWells: 8,
    averageProduction: "42.000 m³/dia",
    gasPressureOrDepth: "Pressão de Linha: 450 - 680 PSI",
  },
};

export interface CatalogItem {
  id: string;
  targetAsset: AssetId;
  title: string;
  badge: string;
  badgeClass: string;
  image: string;
  summary: string;
  method: string;
  trl: string;
  isAvailable: boolean;
  requiresAuth: boolean;
  accessLabel: string;
}

export const SIMULATION_CATALOG: readonly CatalogItem[] = [
  {
    id: "quiambina-bm",
    targetAsset: "quiambina",
    title: "Campo de Quiambina — Bombeio Mecânico C-456D",
    badge: "RV ÓLEO • BM",
    badgeClass: "badge-oil",
    image: "/assets/images/quiambina_field.jpg",
    summary:
      "Unidade convencional C-456D em 3D, controle cinemático de SPM, curso da haste e traçado da Carta Dinamométrica de superfície e fundo ao vivo.",
    method: "Bombeio Mecânico (BM)",
    trl: "TRL 5 • WebGL Interativo",
    isAvailable: true,
    requiresAuth: false,
    accessLabel: "Acesso Aberto (WebGL)",
  },
  {
    id: "mamoeiro-gas",
    targetAsset: "mamoeiro",
    title: "Fazenda Mamoeiro — Estação de Gás Natural",
    badge: "RV GÁS • COMPRESSÃO",
    badgeClass: "badge-gas",
    image: "/assets/images/fazenda_mamoeiro.jpg",
    summary:
      "Manifold de alta pressão, separadores verticais bifásicos, compressores alternativos e telemetria de vazão com injeção de falhas operacionais.",
    method: "Compressão de Gás",
    trl: "TRL 5 • WebGL Interativo",
    isAvailable: true,
    requiresAuth: false,
    accessLabel: "Acesso Aberto (WebGL)",
  },
  {
    id: "quiambina-bcp",
    targetAsset: "quiambina",
    title: "Biblioteca Modular: Bomba de Cavidades Progressivas (BCP)",
    badge: "EXPANSÃO • BCP",
    badgeClass: "badge-method",
    image: "/assets/images/quiambina_field.jpg",
    summary:
      "Modelo derivado do ambiente base para estudo de elevação artificial em fluidos viscosos, controle de torque e desgaste de estator.",
    method: "Cavidades Progressivas (BCP)",
    trl: "TRL 3 • Modelagem 3D",
    isAvailable: false,
    requiresAuth: true,
    accessLabel: "Requer Cadastro Técnico",
  },
  {
    id: "mamoeiro-gaslift",
    targetAsset: "mamoeiro",
    title: "Biblioteca Modular: Gas Lift Contínuo & Intermitente",
    badge: "EXPANSÃO • GAS LIFT",
    badgeClass: "badge-method",
    image: "/assets/images/fazenda_mamoeiro.jpg",
    summary:
      "Simulação de injeção de gás comprimido em coluna de produção, mandris de gas lift e curva de resposta de afluência.",
    method: "Gas Lift Contínuo",
    trl: "TRL 3 • Modelagem 3D",
    isAvailable: false,
    requiresAuth: true,
    accessLabel: "Requer Cadastro Técnico",
  },
  {
    id: "vr-immersive-multiuser",
    targetAsset: "quiambina",
    title: "Ambiente Imersivo Oculus VR & Salas Multiusuário",
    badge: "WEBXR • IMERSIVO",
    badgeClass: "badge-transition",
    image: "/assets/images/team_research.jpg",
    summary:
      "Experiência em Realidade Virtual imersiva 6DoF para headsets VR, formação em equipe de campo e inspeção técnica com gêmeo digital 1:1.",
    method: "VR Imersivo Colaborativo",
    trl: "TRL 4 • Protótipo de Rede",
    isAvailable: false,
    requiresAuth: true,
    accessLabel: "Requer Cadastro Técnico",
  },
];

/** Ativo de um parâmetro de URL (?campo=); valores desconhecidos caem no bombeio de Quiambina. */
export function toAssetId(value: unknown): AssetId {
  return value === "mamoeiro" ? "mamoeiro" : "quiambina";
}
