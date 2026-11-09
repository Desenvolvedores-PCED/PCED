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

export interface Achievement {
  id: string;
  icon: string;
  title: string;
  description: string;
  unlocked: boolean;
  /** Quanto falta, para conquistas por meta numérica (mostrado enquanto bloqueada). */
  progress?: { current: number; target: number };
}

/** Níveis da conquista de sequência de dias: cada um leva ao próximo, até o máximo. */
export const STREAK_TIERS: readonly { days: number; icon: string; title: string }[] = [
  { days: 3, icon: "🔥", title: "Constância" },
  { days: 7, icon: "🏅", title: "Semana completa" },
  { days: 30, icon: "🥈", title: "Mês de estudo" },
  { days: 90, icon: "🥇", title: "Trimestre dedicado" },
  { days: 120, icon: "🏆", title: "Referência do Campo Escola" },
];

/** Conquistas, todas derivadas de ações registradas (nenhuma depende só de acesso). */
export function achievements(
  progress: LearningProgress,
  moduleIds: ReadonlySet<string>,
  today: string,
): Achievement[] {
  const studied = progress.completedModules.filter((id) => moduleIds.has(id)).length;
  const total = moduleIds.size;
  const types = new Set(progress.activities.map((a) => a.type));
  const streak = Math.max(currentStreak(progress.accessDays, today), bestStreak(progress.accessDays));
  const half = Math.ceil(total / 2);

  return [
    {
      id: "primeiro-modulo",
      icon: "📘",
      title: "Primeiros passos",
      description: "Estudar o primeiro módulo temático.",
      unlocked: studied >= 1,
    },
    {
      id: "metade-modulos",
      icon: "📚",
      title: "Meio caminho",
      description: "Estudar metade dos módulos temáticos.",
      unlocked: total > 0 && studied >= half,
      progress: total > 0 ? { current: Math.min(studied, half), target: half } : undefined,
    },
    {
      id: "todos-modulos",
      icon: "🎓",
      title: "Trilha completa",
      description: "Estudar todos os módulos temáticos.",
      unlocked: total > 0 && studied >= total,
      progress: total > 0 ? { current: studied, target: total } : undefined,
    },
    {
      id: "pratica-rv",
      icon: "🥽",
      title: "Em campo virtual",
      description: "Abrir uma sessão no simulador RV.",
      unlocked: types.has("simulador-rv"),
    },
    {
      id: "analista",
      icon: "🧪",
      title: "Analista",
      description: "Emitir um relatório de screening e um do Agente Geológico.",
      unlocked: types.has("relatorio-screening") && types.has("relatorio-agente"),
    },
    ...STREAK_TIERS.map((tier) => ({
      id: `sequencia-${tier.days}`,
      icon: tier.icon,
      title: tier.title,
      description: `Acessar a plataforma ${tier.days} dias seguidos.`,
      unlocked: streak >= tier.days,
      progress: { current: Math.min(streak, tier.days), target: tier.days },
    })),
  ];
}
