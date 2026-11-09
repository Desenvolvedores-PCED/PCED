/**
 * Progresso da Área do aluno: separado por pessoa, um acesso por dia e valores validados.
 */

import { LearningProgressStore, mergeProgress, progressKey } from "@/services/LearningProgressStore";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

test("a chave ignora acentos, maiúsculas e espaços extras", () => {
  expect(progressKey("  Anna Lýdia ")).toBe(progressKey("anna lydia"));
});

test("marca e desmarca módulos por pessoa", () => {
  const store = new LearningProgressStore(memoryStorage());

  store.toggleModule("Ana", "m1");
  expect(store.get("Ana").completedModules).toEqual(["m1"]);
  expect(store.get("Bruno").completedModules).toEqual([]);

  store.toggleModule("Ana", "m1");
  expect(store.get("Ana").completedModules).toEqual([]);
});

test("registra um acesso por dia, do mais recente ao mais antigo", () => {
  const storage = memoryStorage();
  const store = new LearningProgressStore(storage);

  store.recordAccess("Ana", "2026-11-07");
  store.recordAccess("Ana", "2026-11-08");
  store.recordAccess("Ana", "2026-11-08");

  expect(new LearningProgressStore(storage).get("Ana").accessDays).toEqual(["2026-11-08", "2026-11-07"]);
});

test("descarta valores guardados inválidos", () => {
  const storage = memoryStorage();
  storage.setItem(progressKey("Ana"), JSON.stringify({ completedModules: "x", accessDays: [1] }));

  expect(new LearningProgressStore(storage).get("Ana")).toEqual({
    completedModules: [],
    accessDays: [],
    activities: [],
    profile: { bio: "", interests: "", link: "" },
  });
});

test("registra cada atividade uma vez por dia e conta o dia como acesso", () => {
  const store = new LearningProgressStore(memoryStorage());

  store.recordActivity("Ana", "simulador-rv", "2026-11-08");
  store.recordActivity("Ana", "simulador-rv", "2026-11-08");
  store.recordActivity("Ana", "relatorio-agente", "2026-11-08");

  expect(store.get("Ana").activities).toEqual([
    { type: "relatorio-agente", day: "2026-11-08" },
    { type: "simulador-rv", day: "2026-11-08" },
  ]);
  expect(store.get("Ana").accessDays).toEqual(["2026-11-08"]);
});

test("o perfil complementar recusa links que não são https", () => {
  const store = new LearningProgressStore(memoryStorage());

  store.setProfile("Ana", { bio: "  Geóloga  ", interests: "CCUS", link: "javascript:alert(1)" });
  expect(store.get("Ana").profile).toEqual({ bio: "Geóloga", interests: "CCUS", link: "" });

  store.setProfile("Ana", { bio: "", interests: "", link: "https://lattes.cnpq.br/123" });
  expect(store.get("Ana").profile.link).toBe("https://lattes.cnpq.br/123");
});

test("apagar o progresso volta ao estado inicial", () => {
  const store = new LearningProgressStore(memoryStorage());
  store.toggleModule("Ana", "m1");

  store.clear("Ana");

  expect(store.get("Ana").completedModules).toEqual([]);
});

test("juntar com a conta não perde nada de nenhum dos lados", () => {
  const local = {
    completedModules: ["m1"],
    accessDays: ["2026-11-08"],
    activities: [{ type: "simulador-rv" as const, day: "2026-11-08" }],
    profile: { bio: "Local", interests: "", link: "" },
  };
  const remote = {
    completedModules: ["m2", "m1"],
    accessDays: ["2026-11-07"],
    activities: [],
    profile: { bio: "", interests: "CCUS", link: "" },
  };

  expect(mergeProgress(local, remote)).toEqual({
    completedModules: ["m2", "m1"],
    accessDays: ["2026-11-08", "2026-11-07"],
    activities: [{ type: "simulador-rv", day: "2026-11-08" }],
    profile: { bio: "Local", interests: "CCUS", link: "" },
  });
});
