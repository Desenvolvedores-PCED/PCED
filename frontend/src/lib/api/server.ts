/**
 * Acesso à API do Django a partir do servidor Next (Server Components).
 *
 * `server-only` garante que este módulo nunca entre no JavaScript do navegador: o endereço
 * interno do Django (BACKEND_URL) fica só no servidor. O conteúdo do site muda pouco, então
 * a resposta fica em cache de dados por 60 s (as páginas continuam dinâmicas por causa do
 * nonce da CSP, mas não consultam o Django a cada visita).
 */

import "server-only";

import { connection } from "next/server";

import { backendUrl } from "@/lib/env";
import type { ChallengePanel } from "@/services/ChallengeService";
import type { PcedData } from "@/types/api";

import { ApiClient, ApiError } from "./ApiClient";

const CONTENT_REVALIDATE_SECONDS = 60;
/**
 * Limite de espera pelo Django. No plano gratuito do Render o serviço "dorme" e leva 1-2 min
 * para acordar; sem limite, a página ficava presa até o tempo máximo da Vercel (300 s).
 */
const SERVER_FETCH_TIMEOUT_MS = 12_000;

/** Última resposta boa de cada endpoint, servida enquanto o Django está lento ou acordando. */
const lastGood = new Map<string, unknown>();

/** Cliente da API apontando direto para o Django, com cache de dados do Next e tempo limite. */
function serverClient(): ApiClient {
  return new ApiClient(backendUrl(), (input, init) =>
    fetch(input, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(SERVER_FETCH_TIMEOUT_MS),
      next: { revalidate: CONTENT_REVALIDATE_SECONDS },
    }),
  );
}

/** Busca e guarda a resposta; se falhar, devolve a última boa (ou repassa o erro). */
async function getWithFallback<T>(path: string): Promise<T> {
  try {
    const data = await serverClient().get<T>(path);
    lastGood.set(path, data);
    return data;
  } catch (err) {
    if (lastGood.has(path)) return lastGood.get(path) as T;
    throw err;
  }
}

/** Resultado da carga do conteúdo: os dados ou o motivo da falha (a página decide o que mostrar). */
export type ContentResult = { ok: true; data: PcedData } | { ok: false; error: string };

/** Todo o conteúdo do site (GET /api/pced-data/), sem lançar erro. */
export async function loadSiteContent(): Promise<ContentResult> {
  // Só durante uma requisição: o build não tenta buscar conteúdo (o Django pode nem estar no ar)
  await connection();
  try {
    return { ok: true, data: await getWithFallback<PcedData>("/pced-data/") };
  } catch (err) {
    const message = err instanceof ApiError ? err.message : "Falha ao consultar o servidor de dados.";
    console.error("Falha ao carregar /api/pced-data/:", err);
    return { ok: false, error: message };
  }
}

/**
 * Painel dos desafios da página inicial (GET /api/desafios/painel/). Devolve null se o Django
 * não responder: a página mostra o aviso no próprio painel, sem derrubar o resto.
 */
export async function loadChallengePanel(): Promise<ChallengePanel | null> {
  await connection();
  try {
    return await getWithFallback<ChallengePanel>("/desafios/painel/");
  } catch (err) {
    console.error("Falha ao carregar /api/desafios/painel/:", err);
    return null;
  }
}
