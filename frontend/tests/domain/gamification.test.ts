/**
 * Regras de gamificação: dias seguidos, pontuação transparente e conquistas por ações reais.
 */

import { POINTS, achievements, bestStreak, currentStreak, score } from "@/domain/learning/gamification";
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

test("conquistas dependem de ações registradas", () => {
  const unlocked = (progress: LearningProgress) =>
    achievements(progress, MODULES, "2026-11-08")
      .filter((badge) => badge.unlocked)
      .map((badge) => badge.id);

  expect(unlocked(EMPTY_PROGRESS)).toEqual([]);
  expect(
    unlocked({
      completedModules: ["m1", "m2"],
      accessDays: ["2026-11-08", "2026-11-07", "2026-11-06"],
      activities: [
        { type: "relatorio-screening", day: "2026-11-08" },
        { type: "relatorio-agente", day: "2026-11-07" },
      ],
      profile: EMPTY_PROFILE,
    }),
  ).toEqual(["primeiro-modulo", "metade-modulos", "analista", "sequencia-3"]);
});

test("a sequência de dias sobe por níveis até a conquista máxima", () => {
  const days = Array.from({ length: 8 }, (_, i) => `2026-11-${String(8 - i).padStart(2, "0")}`);
  const badges = achievements({ ...EMPTY_PROGRESS, accessDays: days }, MODULES, "2026-11-08");
  const tiers = badges.filter((badge) => badge.id.startsWith("sequencia-"));

  expect(tiers.map((badge) => [badge.id, badge.unlocked])).toEqual([
    ["sequencia-3", true],
    ["sequencia-7", true],
    ["sequencia-30", false],
    ["sequencia-90", false],
    ["sequencia-120", false],
  ]);
  expect(tiers[2]!.progress).toEqual({ current: 8, target: 30 });
});
