/**
 * Progresso de aprendizagem da Área do aluno (Etapas 7 e 8).
 *
 * Enquanto a plataforma não tem login com senha, o progresso fica no localStorage deste
 * navegador, separado por pessoa cadastrada (chave derivada do nome da sessão). Guarda só o
 * que aconteceu de fato: módulos marcados como estudados, dias de acesso e atividades
 * práticas concluídas nas ferramentas. Nada é inventado nem enviado ao servidor.
 */

/** Atividades práticas registradas automaticamente pelas ferramentas da plataforma. */
export type ActivityType = "simulador-rv" | "relatorio-screening" | "relatorio-agente";

export interface ActivityRecord {
  type: ActivityType;
  /** Dia em que aconteceu (AAAA-MM-DD). */
  day: string;
}

/** Informações complementares e opcionais do perfil, editadas em Configurações. */
export interface ProfileDetails {
  bio: string;
  interests: string;
  /** Link profissional (LinkedIn, Lattes, página institucional); só https. */
  link: string;
}

export interface LearningProgress {
  /** ids dos módulos temáticos marcados como estudados. */
  completedModules: string[];
  /** Dias de acesso à plataforma (AAAA-MM-DD), do mais recente ao mais antigo. */
  accessDays: string[];
  /** Atividades práticas, uma por tipo e por dia, da mais recente à mais antiga. */
  activities: ActivityRecord[];
  profile: ProfileDetails;
}

const PREFIX = "pced_progress:";
/** Quantos dias de acesso guardar no histórico. */
const MAX_DAYS = 60;
/** Quantas atividades guardar. */
const MAX_ACTIVITIES = 200;

const ACTIVITY_TYPES: ReadonlySet<string> = new Set<ActivityType>([
  "simulador-rv",
  "relatorio-screening",
  "relatorio-agente",
]);

export const EMPTY_PROFILE: ProfileDetails = { bio: "", interests: "", link: "" };

export const EMPTY_PROGRESS: LearningProgress = {
  completedModules: [],
  accessDays: [],
  activities: [],
  profile: EMPTY_PROFILE,
};

/** Limites dos campos do perfil complementar. */
export const PROFILE_LIMITS = { bio: 400, interests: 200, link: 300 } as const;

/** Aceita só endereços https válidos (evita javascript: e afins). */
export function isSafeLink(value: string): boolean {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function cleanProfile(value: unknown): ProfileDetails {
  if (!value || typeof value !== "object") return EMPTY_PROFILE;
  const raw = value as Record<string, unknown>;
  const text = (key: keyof ProfileDetails) =>
    typeof raw[key] === "string" ? (raw[key] as string).trim().slice(0, PROFILE_LIMITS[key]) : "";
  const link = text("link");
  return { bio: text("bio"), interests: text("interests"), link: isSafeLink(link) ? link : "" };
}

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

function isActivity(value: unknown): value is ActivityRecord {
  if (!value || typeof value !== "object") return false;
  const { type, day } = value as Record<string, unknown>;
  return typeof type === "string" && ACTIVITY_TYPES.has(type) && typeof day === "string";
}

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

  /** Registra uma atividade prática (uma vez por tipo e por dia); também conta como acesso. */
  recordActivity(userName: string, type: ActivityType, day: string = localDay()): void {
    this.recordAccess(userName, day);
    const current = this.get(userName);
    if (current.activities.some((a) => a.type === type && a.day === day)) return;
    const activities = [{ type, day }, ...current.activities].slice(0, MAX_ACTIVITIES);
    this.write(userName, { ...current, activities });
  }

  /** Atualiza o perfil complementar (valores limpos e limitados). */
  setProfile(userName: string, profile: ProfileDetails): void {
    this.write(userName, { ...this.get(userName), profile: cleanProfile(profile) });
  }

  /** Substitui o progresso (ex.: depois de juntar com o que está salvo na conta). */
  replace(userName: string, progress: LearningProgress): void {
    this.write(userName, progress);
  }

  /** Apaga todo o progresso desta pessoa neste navegador. */
  clear(userName: string): void {
    const key = progressKey(userName);
    try {
      this.storage?.removeItem(key);
    } catch {
      // Sem armazenamento: basta limpar a memória
    }
    this.cache.set(key, EMPTY_PROGRESS);
    this.listeners.forEach((listener) => listener());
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
      if (!parsed || typeof parsed !== "object") return EMPTY_PROGRESS;
      const { completedModules, accessDays, activities, profile } = parsed as Record<string, unknown>;
      return {
        completedModules: isStringArray(completedModules) ? completedModules : [],
        accessDays: isStringArray(accessDays) ? accessDays.slice(0, MAX_DAYS) : [],
        activities: Array.isArray(activities) ? activities.filter(isActivity).slice(0, MAX_ACTIVITIES) : [],
        profile: cleanProfile(profile),
      };
    } catch {
      return EMPTY_PROGRESS;
    }
  }
}

let shared: LearningProgressStore | null = null;

/** Instância única do navegador (criada no primeiro uso, nunca no servidor). */
export function learningProgressStore(): LearningProgressStore {
  shared ??= new LearningProgressStore();
  return shared;
}

const unique = <T>(items: T[], key: (item: T) => string): T[] => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/**
 * Junta o progresso deste navegador com o salvo na conta, sem perder nada de nenhum dos
 * dois: módulos, dias e atividades viram a união; no perfil, vale o campo preenchido da
 * conta e, se estiver vazio, o deste navegador.
 */
export function mergeProgress(local: LearningProgress, remote: LearningProgress): LearningProgress {
  const byDayDesc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);
  return {
    completedModules: unique([...remote.completedModules, ...local.completedModules], (id) => id),
    accessDays: unique([...remote.accessDays, ...local.accessDays], (d) => d)
      .sort(byDayDesc)
      .slice(0, MAX_DAYS),
    activities: unique([...remote.activities, ...local.activities], (a) => `${a.type}|${a.day}`)
      .sort((a, b) => byDayDesc(a.day, b.day))
      .slice(0, MAX_ACTIVITIES),
    profile: {
      bio: remote.profile.bio || local.profile.bio,
      interests: remote.profile.interests || local.profile.interests,
      link: remote.profile.link || local.profile.link,
    },
  };
}

/** Igualdade por conteúdo (para não reenviar o que não mudou). */
export function sameProgress(a: LearningProgress, b: LearningProgress): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
