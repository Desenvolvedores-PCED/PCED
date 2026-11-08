/**
 * Progresso de aprendizagem da Área do aluno (Etapa 7).
 *
 * Enquanto a plataforma não tem login com senha, o progresso fica no localStorage deste
 * navegador, separado por pessoa cadastrada (chave derivada do nome da sessão). Guarda só o
 * que a própria pessoa marcou: módulos estudados e os dias em que abriu a área. Nada é
 * inventado nem enviado ao servidor.
 */

export interface LearningProgress {
  /** ids dos módulos temáticos marcados como estudados. */
  completedModules: string[];
  /** Dias de acesso à área (AAAA-MM-DD), do mais recente ao mais antigo. */
  accessDays: string[];
}

const PREFIX = "pced_progress:";
/** Quantos dias de acesso guardar no histórico. */
const MAX_DAYS = 30;

const EMPTY: LearningProgress = { completedModules: [], accessDays: [] };

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Chave estável a partir do nome (sem acentos, minúsculas). */
export function progressKey(userName: string): string {
  const slug = userName.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, "-");
  return PREFIX + slug;
}

/** Data local no formato AAAA-MM-DD. */
export function localDay(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

export class LearningProgressStore {
  private readonly listeners = new Set<() => void>();
  private readonly cache = new Map<string, LearningProgress>();

  constructor(private readonly storage: Storage | null = safeLocalStorage()) {}

  /** Progresso da pessoa (mesma referência enquanto não muda, para o useSyncExternalStore). */
  get(userName: string): LearningProgress {
    const key = progressKey(userName);
    let value = this.cache.get(key);
    if (!value) {
      value = this.read(key);
      this.cache.set(key, value);
    }
    return value;
  }

  /** Marca ou desmarca um módulo como estudado. */
  toggleModule(userName: string, moduleId: string): void {
    const current = this.get(userName);
    const done = current.completedModules.includes(moduleId);
    this.write(userName, {
      ...current,
      completedModules: done
        ? current.completedModules.filter((id) => id !== moduleId)
        : [...current.completedModules, moduleId],
    });
  }

  /** Registra o acesso de hoje (uma vez por dia). */
  recordAccess(userName: string, day: string = localDay()): void {
    const current = this.get(userName);
    if (current.accessDays[0] === day) return;
    const days = [day, ...current.accessDays.filter((d) => d !== day)].slice(0, MAX_DAYS);
    this.write(userName, { ...current, accessDays: days });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private write(userName: string, value: LearningProgress): void {
    const key = progressKey(userName);
    try {
      this.storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Sem armazenamento (ex.: navegação privada): vale só enquanto a página estiver aberta
    }
    this.cache.set(key, value);
    this.listeners.forEach((listener) => listener());
  }

  /** Lê e valida o valor guardado (pode ter sido alterado à mão). */
  private read(key: string): LearningProgress {
    try {
      const parsed: unknown = JSON.parse(this.storage?.getItem(key) ?? "null");
      if (!parsed || typeof parsed !== "object") return EMPTY;
      const { completedModules, accessDays } = parsed as Record<string, unknown>;
      return {
        completedModules: isStringArray(completedModules) ? completedModules : [],
        accessDays: isStringArray(accessDays) ? accessDays.slice(0, MAX_DAYS) : [],
      };
    } catch {
      return EMPTY;
    }
  }
}

let shared: LearningProgressStore | null = null;

/** Instância única do navegador (criada no primeiro uso, nunca no servidor). */
export function learningProgressStore(): LearningProgressStore {
  shared ??= new LearningProgressStore();
  return shared;
}
