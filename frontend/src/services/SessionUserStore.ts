/**
 * Conta que entrou na plataforma, como a interface a mostra (nome, perfil e e-mail).
 *
 * É só um espelho para a interface: quem decide se a pessoa está logada é a sessão do Django
 * (cookie HttpOnly). O PlatformProvider confere /api/conta/ ao abrir cada página e atualiza
 * este espelho. Fica no sessionStorage para o cabeçalho não piscar entre páginas.
 * O hook useSessionUser assina as mudanças com subscribe().
 */

export interface SessionUser {
  nome: string;
  perfil: string;
  /** E-mail da conta (identifica o progresso guardado). */
  email?: string;
}

/** Chave do progresso da pessoa: o e-mail da conta (ou o nome, nos registros antigos). */
export function userKey(user: SessionUser): string {
  return user.email || user.nome;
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
    const value: SessionUser = { nome: user.nome, perfil: user.perfil, email: user.email };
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
      const { nome, perfil, email, loggedIn } = parsed as Record<string, unknown>;
      if (loggedIn !== true || typeof nome !== "string" || !nome.trim()) return null;
      return {
        nome,
        perfil: typeof perfil === "string" ? perfil : "",
        email: typeof email === "string" ? email : undefined,
      };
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
