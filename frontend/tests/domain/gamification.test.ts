/**
 * Regras de gamificação: dias seguidos, pontuação transparente e conquistas por ações reais.
 */

import { POINTS, achievementGroups, bestStreak, currentStreak, score } from "@/domain/learning/gamification";
import { EMPTY_PROFILE, EMPTY_PROGRESS, type LearningProgress } from "@/services/LearningProgressStore";

const MODULES = new Set(["m1", "m2", "m3", "m4"]);

test("conta dias seguidos até hoje, mantendo a sequência se o último acesso foi ontem", () => {
  const days = ["2026-11-08", "2026-11-07", "2026-11-06", "2026-11-03"];

  expect(currentStreak(days, "2026-11-08")).toBe(3);
  expect(currentStreak(days, "2026-11-09")).toBe(3);
  expect(currentStreak(days, "2026-11-10")).toBe(0);
  expect(currentStreak([], "2026-11-08")).toBe(0);
});

test("a sequência atravessa a virada de mês", () => {
  expect(currentStreak(["2026-12-01", "2026-11-30"], "2026-12-01")).toBe(2);
});

test("guarda o recorde de dias seguidos", () => {
  expect(bestStreak(["2026-11-08", "2026-11-05", "2026-11-04", "2026-11-03"])).toBe(3);
});

test("a pontuação valoriza estudo e prática acima do acesso", () => {
  const progress: LearningProgress = {
    completedModules: ["m1", "m2", "removido"],
    accessDays: ["2026-11-08", "2026-11-07"],
    activities: [{ type: "simulador-rv", day: "2026-11-08" }],
    profile: EMPTY_PROFILE,
  };

  expect(score(progress, MODULES)).toEqual({
    total: 2 * POINTS.module + POINTS.activity + 2 * POINTS.accessDay,
    modules: 2 * POINTS.module,
    activities: POINTS.activity,
    access: 2 * POINTS.accessDay,
  });
});

test("conquistas evoluem por níveis e dependem de ações registradas", () => {
  const groups = (progress: LearningProgress) =>
    Object.fromEntries(achievementGroups(progress, MODULES, "2026-11-08").map((g) => [g.id, g]));

  const empty = groups(EMPTY_PROGRESS);
  expect(Object.values(empty).every((g) => g.reached === 0)).toBe(true);
  expect(empty.sequencia!.next).toMatchObject({ target: 3 });

  const active = groups({
    completedModules: ["m1", "m2"],
    accessDays: Array.from({ length: 8 }, (_, i) => `2026-11-${String(8 - i).padStart(2, "0")}`),
    activities: [
      { type: "relatorio-screening", day: "2026-11-08" },
      { type: "relatorio-agente", day: "2026-11-07" },
    ],
    profile: EMPTY_PROFILE,
  });

  expect(active.sequencia).toMatchObject({
    value: 8,
    reached: 2,
    current: { target: 7 },
    next: { target: 30 },
  });
  expect(active.modulos).toMatchObject({ value: 2, reached: 2, next: { target: 4 } });
  expect(active.analista).toMatchObject({ reached: 2, next: undefined });
  expect(active.simulador!.reached).toBe(0);
});
