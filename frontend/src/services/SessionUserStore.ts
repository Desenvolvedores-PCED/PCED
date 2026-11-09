/**
 * Quem se cadastrou para o acesso aos ambientes em RV nesta sessão do navegador.
 *
 * Fica no sessionStorage (vale entre páginas até fechar a aba) e só guarda o que a interface
 * mostra: nome e perfil. Não é autenticação — o back-end não confia nisso para nada.
 * O hook useSessionUser assina as mudanças com subscribe().
 */

export interface SessionUser {
  nome: string;
  perfil: string;
}

const STORAGE_KEY = "pced_user";

/** sessionStorage, ou null quando o navegador bloqueia o acesso. */
function safeSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export class SessionUserStore {
  private readonly listeners = new Set<() => void>();
  /** Valor lido uma vez e guardado: o useSyncExternalStore exige a mesma referência. */
  private cached: SessionUser | null | undefined;

  constructor(private readonly storage: Storage | null = safeSessionStorage()) {}

  /** Usuário atual (null se ninguém se cadastrou nesta sessão). */
  get current(): SessionUser | null {
    if (this.cached === undefined) this.cached = this.read();
    return this.cached;
  }

  /** Guarda o cadastro e avisa os assinantes. */
  signIn(user: SessionUser): void {
    const value: SessionUser = { nome: user.nome, perfil: user.perfil };
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify({ ...value, loggedIn: true }));
    } catch {
      // Sem armazenamento (ex.: navegação privada): vale só enquanto a página estiver aberta
    }
    this.cached = value;
    this.listeners.forEach((listener) => listener());
  }

  /** Encerra a sessão deste navegador. */
  signOut(): void {
    try {
      this.storage?.removeItem(STORAGE_KEY);
    } catch {
      // Sem armazenamento: basta limpar a memória
    }
    this.cached = null;
    this.listeners.forEach((listener) => listener());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** Lê e valida o valor guardado (pode ter sido alterado à mão). */
  private read(): SessionUser | null {
    try {
      const parsed: unknown = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? "null");
      if (!parsed || typeof parsed !== "object") return null;
      const { nome, perfil, loggedIn } = parsed as Record<string, unknown>;
      if (loggedIn !== true || typeof nome !== "string" || !nome.trim()) return null;
      return { nome, perfil: typeof perfil === "string" ? perfil : "" };
    } catch {
      return null;
    }
  }
}

let shared: SessionUserStore | null = null;

/** Instância única do navegador (criada no primeiro uso, nunca no servidor). */
export function sessionUserStore(): SessionUserStore {
  shared ??= new SessionUserStore();
  return shared;
}
