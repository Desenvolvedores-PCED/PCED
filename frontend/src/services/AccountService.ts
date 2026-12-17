/**
 * Contas da plataforma com senha (rotas /api/conta/ do Django).
 *
 * O login usa a sessão do Django (cookie HttpOnly, que o JavaScript não lê). Como há uma
 * credencial, todo envio leva o token CSRF, buscado em /api/conta/csrf/ e guardado só em
 * memória. O Django troca o token no login e na saída; por isso ele é renovado nesses
 * momentos e, se um envio for recusado por CSRF (403), buscado de novo uma vez.
 */

import { ApiError, type ApiClient, apiClient } from "@/lib/api/ApiClient";
import type {
  AccountProfileUpdate,
  AccountType,
  EducationLevel,
  PasswordChange,
  ProfileCategory,
} from "@/types/api";

import type { LearningProgress } from "./LearningProgressStore";

export interface Account {
  nome: string;
  email: string;
  perfil: string;
  categoria: ProfileCategory | "";
  tipoConta: AccountType | "";
  instituicao: string;
  cargo?: string;
  areaAtuacao?: string;
  curso?: string;
  nivelFormacao?: EducationLevel | "";
  pais?: string;
  estado?: string;
}

export interface AccountRegistration {
  nome: string;
  email: string;
  instituicao: string;
  categoria: ProfileCategory | "";
  cargo: string;
  area_atuacao: string;
  curso: string;
  nivel_formacao: EducationLevel | "";
  pais: string;
  estado: string;
  aceite_termos: boolean;
  origem: "pced" | "rv" | "index" | "";
  senha: string;
  senha_confirmacao: string;
}

/** Faz o django-axes responder em JSON quando bloqueia tentativas de login. */
const AJAX = { "X-Requested-With": "XMLHttpRequest" };

export class AccountService {
  private token: string | null = null;

  constructor(private readonly client: ApiClient = apiClient) {}

  /** Conta logada nesta sessão (null se ninguém entrou). */
  async current(): Promise<Account | null> {
    const { conta } = await this.client.get<{ conta: Account | null }>("/conta/");
    return conta;
  }

  async register(data: AccountRegistration): Promise<Account> {
    const { conta } = await this.send<{ conta: Account }>("/conta/cadastro/", data);
    this.token = null; // o Django troca o token no login
    return conta;
  }

  async signIn(email: string, senha: string): Promise<Account> {
    const { conta } = await this.send<{ conta: Account }>("/conta/entrar/", { email, senha });
    this.token = null;
    return conta;
  }

  async signOut(): Promise<void> {
    await this.send("/conta/sair/", {});
    this.token = null;
  }

  /** Edita os próprios dados cadastrais e devolve a conta já atualizada. */
  async updateProfile(data: AccountProfileUpdate): Promise<Account> {
    const { conta } = await this.send<{ conta: Account }>("/conta/perfil/", data);
    return conta;
  }

  /** Troca a senha (exige a atual); o servidor encerra a sessão, que precisa ser refeita. */
  async changePassword(data: PasswordChange): Promise<void> {
    await this.send("/conta/senha/", data);
    this.token = null; // por segurança, busca um token novo no próximo envio
  }

  async getProgress(): Promise<LearningProgress> {
    const { progresso } = await this.client.get<{ progresso: LearningProgress }>("/conta/progresso/");
    return progresso;
  }

  async saveProgress(progress: LearningProgress): Promise<LearningProgress> {
    const { progresso } = await this.send<{ progresso: LearningProgress }>("/conta/progresso/", progress);
    return progresso;
  }

  /** POST autenticado em outra rota da plataforma (ex.: fóruns), com o mesmo CSRF. */
  post<T>(path: string, body: unknown): Promise<T> {
    return this.send<T>(path, body);
  }

  private async csrf(): Promise<string> {
    if (!this.token) {
      const { csrfToken } = await this.client.get<{ csrfToken: string }>("/conta/csrf/");
      this.token = csrfToken;
    }
    return this.token;
  }

  /** POST com o token CSRF; em 403 por token vencido, renova e tenta mais uma vez. */
  private async send<T>(path: string, body: unknown, retry = true): Promise<T> {
    const headers = { ...AJAX, "X-CSRFToken": await this.csrf() };
    try {
      return await this.client.post<T>(path, body, { headers });
    } catch (err) {
      if (retry && err instanceof ApiError && err.status === 403) {
        this.token = null;
        return this.send<T>(path, body, false);
      }
      throw err;
    }
  }
}

let shared: AccountService | null = null;

export function accountService(): AccountService {
  shared ??= new AccountService();
  return shared;
}
