/**
 * Fórum das empresas: publicações e desafios (rotas /api/desafios/ do Django).
 *
 * Ler é público. Publicar (só contas de empresas e instituições), confirmar participação e
 * enviar a resolução usam a conta logada; o AccountService cuida do token CSRF.
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";

import { accountService } from "./AccountService";
import type { ModerationStatus } from "./ForumService";

export type PublicationType = "desafio" | "post";
export type SubmissionMethod = "plataforma" | "email" | "link";

export interface ChallengeSummary {
  id: number;
  tipo: PublicationType;
  tipoLabel: string;
  titulo: string;
  resumo: string;
  organizacao: string;
  status: ModerationStatus;
  publicadoEm: string | null;
  criadoEm: string;
  /** Data AAAA-MM-DD (só desafios). */
  prazoEntrega: string | null;
  encerrado: boolean;
  formaEnvio: SubmissionMethod | "";
  formaEnvioLabel: string;
  participantes: number;
  motivo?: string;
}

export interface ChallengeStage {
  id: number;
  titulo: string;
  descricao: string;
  prazo: string;
  encerrada: boolean;
}

export interface Resolution {
  link: string;
  comentario: string;
  enviadaEm: string | null;
}

export interface ChallengeDetail extends ChallengeSummary {
  descricao: string;
  contatoEnvio: string;
  instrucoesEnvio: string;
  etapas: ChallengeStage[];
  ehAutor: boolean;
  participando: boolean;
  minhaResolucao: Resolution | null;
  /** Só para a proponente: quem confirmou participação (sem e-mail). */
  listaParticipantes: {
    nome: string;
    instituicao: string;
    confirmadoEm: string;
    resolucao: Resolution | null;
  }[];
}

export interface ChallengePanel {
  total: number;
  abertos: number;
  recentes: ChallengeSummary[];
}

export interface ChallengeList {
  publicacoes: ChallengeSummary[];
  pagina: number;
  paginas: number;
  totalDesafios: number;
  podePublicar: boolean;
  formasEnvio: { id: SubmissionMethod; label: string }[];
  minhas: ChallengeSummary[];
  participando: ChallengeSummary[];
}

export interface NewPublication {
  tipo: PublicationType;
  titulo: string;
  resumo: string;
  descricao: string;
  prazoEntrega?: string;
  formaEnvio?: SubmissionMethod;
  contatoEnvio?: string;
  instrucoesEnvio?: string;
  etapas?: { titulo: string; descricao: string; prazo: string }[];
}

export type ChallengeFilter = "" | "abertos" | "encerrados" | "post";

export class ChallengeService {
  constructor(private readonly client: ApiClient = apiClient) {}

  list(filtro: ChallengeFilter = "", pagina = 1): Promise<ChallengeList> {
    const params = new URLSearchParams();
    if (filtro === "post") params.set("tipo", "post");
    else if (filtro) params.set("situacao", filtro);
    if (pagina > 1) params.set("pagina", String(pagina));
    const query = params.toString();
    return this.client.get<ChallengeList>(`/desafios/${query ? `?${query}` : ""}`);
  }

  async get(id: number): Promise<ChallengeDetail> {
    const { publicacao } = await this.client.get<{ publicacao: ChallengeDetail }>(`/desafios/${id}/`);
    return publicacao;
  }

  async create(data: NewPublication): Promise<ChallengeSummary> {
    const { publicacao } = await accountService().post<{ publicacao: ChallengeSummary }>("/desafios/", data);
    return publicacao;
  }

  join(id: number): Promise<{ participando: boolean }> {
    return accountService().post(`/desafios/${id}/participar/`, {});
  }

  submit(id: number, link: string, comentario: string): Promise<{ enviadaEm: string }> {
    return accountService().post(`/desafios/${id}/resolucao/`, { link, comentario });
  }
}

export const challengeService = new ChallengeService();

const DAY = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Data AAAA-MM-DD (prazos) sem deslocar o dia pelo fuso de quem lê. */
export function formatDeadline(day: string | null): string {
  if (!day) return "";
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : DAY.format(date);
}
