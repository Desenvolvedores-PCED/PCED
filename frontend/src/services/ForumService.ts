/**
 * Fóruns da plataforma (rotas /api/forum/ do Django).
 *
 * Ler é público; publicar usa a conta logada (AccountService cuida do token CSRF). Tudo o
 * que é enviado passa pela mediação antes de aparecer para os outros.
 */

import { type ApiClient, apiClient } from "@/lib/api/ApiClient";

import { accountService } from "./AccountService";

export type ModerationStatus = "pendente" | "publicado" | "recusado";

export interface TopicSummary {
  id: number;
  titulo: string;
  categoria: string;
  categoriaLabel: string;
  autor: string;
  criadoEm: string;
  status: ModerationStatus;
  fixado: boolean;
  respostas: number;
  trecho: string;
  motivo?: string;
}

export interface ForumReply {
  id: number;
  autor: string;
  corpo: string;
  criadoEm: string;
  status: ModerationStatus;
  destaque: boolean;
  minha: boolean;
}

export interface TopicDetail extends TopicSummary {
  corpo: string;
  listaRespostas: ForumReply[];
}

export interface TopicList {
  topicos: TopicSummary[];
  pagina: number;
  paginas: number;
  categorias: { id: string; label: string }[];
  meus: TopicSummary[];
}

export class ForumService {
  constructor(private readonly client: ApiClient = apiClient) {}

  list(categoria = "", pagina = 1): Promise<TopicList> {
    const params = new URLSearchParams();
    if (categoria) params.set("categoria", categoria);
    if (pagina > 1) params.set("pagina", String(pagina));
    const query = params.toString();
    return this.client.get<TopicList>(`/forum/topicos/${query ? `?${query}` : ""}`);
  }

  async get(id: number): Promise<TopicDetail> {
    const { topico } = await this.client.get<{ topico: TopicDetail }>(`/forum/topicos/${id}/`);
    return topico;
  }

  async create(data: { titulo: string; corpo: string; categoria: string }): Promise<TopicSummary> {
    const { topico } = await accountService().post<{ topico: TopicSummary }>("/forum/topicos/", data);
    return topico;
  }

  reply(id: number, corpo: string): Promise<{ resposta: { id: number; status: ModerationStatus } }> {
    return accountService().post(`/forum/topicos/${id}/respostas/`, { corpo });
  }
}

export const forumService = new ForumService();

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

export function formatForumDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DATE.format(date);
}

export const STATUS_LABEL: Record<ModerationStatus, string> = {
  pendente: "Aguardando moderação",
  publicado: "Publicado",
  recusado: "Não aprovado",
};
