/**
 * Regras de gamificação da Área do aluno (Etapa 8 do documento orientador).
 *
 * Funções puras, calculadas só a partir do progresso registrado. A pontuação valoriza mais o
 * estudo e as atividades práticas do que o simples acesso, e cada regra é mostrada à pessoa
 * (sem pontos "escondidos").
 */

import type { ActivityType, LearningProgress } from "@/services/LearningProgressStore";

/** Pontos de cada ação, exibidos na tela como estão aqui. */
export const POINTS = {
  module: 10,
  activity: 5,
  accessDay: 1,
} as const;

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  "simulador-rv": "Sessão no simulador RV",
  "relatorio-screening": "Relatório de screening emitido",
  "relatorio-agente": "Relatório do Agente Geológico baixado",
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Número do dia (UTC) de uma data AAAA-MM-DD, para contar dias seguidos sem fuso. */
function dayNumber(day: string): number {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function sortedDayNumbers(days: string[]): number[] {
  return [...new Set(days.map(dayNumber))].sort((a, b) => b - a);
}

/**
 * Dias seguidos de acesso até hoje. Vale também se o último acesso foi ontem (a sequência só
 * se perde quando um dia inteiro passa sem acesso).
 */
export function currentStreak(accessDays: string[], today: string): number {
  const days = sortedDayNumbers(accessDays);
  const first = days[0];
  if (first === undefined || dayNumber(today) - first > 1) return 0;
  let streak = 1;
  for (let i = 1; i < days.length && days[i - 1]! - days[i]! === 1; i += 1) streak += 1;
  return streak;
}

/** Maior sequência de dias seguidos no histórico guardado. */
export function bestStreak(accessDays: string[]): number {
  const days = sortedDayNumbers(accessDays);
  let best = days.length ? 1 : 0;
  let run = 1;
  for (let i = 1; i < days.length; i += 1) {
    run = days[i - 1]! - days[i]! === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

export interface Score {
  total: number;
  modules: number;
  activities: number;
  access: number;
}

/** Pontuação com a parte de cada tipo de ação. Só conta módulos que ainda existem. */
export function score(progress: LearningProgress, moduleIds: ReadonlySet<string>): Score {
  const modules = progress.completedModules.filter((id) => moduleIds.has(id)).length * POINTS.module;
  const activities = progress.activities.length * POINTS.activity;
  const access = progress.accessDays.length * POINTS.accessDay;
  return { total: modules + activities + access, modules, activities, access };
}

/** Um nível de uma conquista: a meta e o nome que a pessoa recebe ao alcançá-la. */
export interface AchievementTier {
  target: number;
  title: string;
  /** Texto curto do emblema (ex.: "7" dias, "50%"). */
  emblem: string;
}

/**
 * Conquista que evolui por níveis (como as sequências de aplicativos de estudo): ao
 * alcançar um nível, a meta seguinte passa a ser exibida com o progresso até ela.
 */
export interface AchievementGroup {
  id: "sequencia" | "modulos" | "analista" | "simulador";
  title: string;
  /** Unidade da contagem, no plural (ex.: "dias seguidos"). */
  unit: string;
  tiers: AchievementTier[];
  /** Valor atual medido (dias seguidos, módulos estudados, tipos de relatório...). */
  value: number;
  /** Quantos níveis já foram alcançados (0 = nenhum). */
  reached: number;
  /** Próximo nível a alcançar (undefined quando todos foram alcançados). */
  next?: AchievementTier;
  /** Nível mais alto já alcançado. */
  current?: AchievementTier;
}

/** Níveis da sequência de dias seguidos, até a conquista máxima. */
export const STREAK_TIERS: AchievementTier[] = [
  { target: 3, title: "Constância", emblem: "3" },
  { target: 7, title: "Semana completa", emblem: "7" },
  { target: 30, title: "Mês de estudo", emblem: "30" },
  { target: 90, title: "Trimestre dedicado", emblem: "90" },
  { target: 120, title: "Referência do Campo Escola", emblem: "120" },
];

function group(
  id: AchievementGroup["id"],
  title: string,
  unit: string,
  tiers: AchievementTier[],
  value: number,
): AchievementGroup {
  const reached = tiers.filter((tier) => value >= tier.target).length;
  return { id, title, unit, tiers, value, reached, next: tiers[reached], current: tiers[reached - 1] };
}

/** Conquistas agrupadas por natureza, todas derivadas de ações registradas. */
export function achievementGroups(
  progress: LearningProgress,
  moduleIds: ReadonlySet<string>,
  today: string,
): AchievementGroup[] {
  const studied = progress.completedModules.filter((id) => moduleIds.has(id)).length;
  const total = moduleIds.size;
  const types = new Set(progress.activities.map((a) => a.type));
  const streak = Math.max(currentStreak(progress.accessDays, today), bestStreak(progress.accessDays));

  const moduleTiers: AchievementTier[] = total
    ? [
        { target: 1, title: "Primeiros passos", emblem: "1" },
        { target: Math.ceil(total / 2), title: "Meio caminho", emblem: "50%" },
        { target: total, title: "Trilha completa", emblem: "100%" },
      ]
    : [];
  const reports = Number(types.has("relatorio-screening")) + Number(types.has("relatorio-agente"));

  return [
    group("sequencia", "Sequência de dias", "dias seguidos", STREAK_TIERS, streak),
    group("modulos", "Trilha de módulos", "módulos estudados", moduleTiers, studied),
    group(
      "analista",
      "Analista",
      "tipos de relatório emitidos",
      [
        { target: 1, title: "Primeira análise", emblem: "A" },
        { target: 2, title: "Analista completo", emblem: "A+" },
      ],
      reports,
    ),
    group(
      "simulador",
      "Campo virtual",
      "sessões no simulador",
      [{ target: 1, title: "Em campo virtual", emblem: "RV" }],
      types.has("simulador-rv") ? 1 : 0,
    ),
  ];
}
