/**
 * Sincroniza o progresso da Área do aluno com a conta (servidor).
 *
 * Ao entrar: busca o que está salvo na conta, junta com o deste navegador (nada se perde) e
 * envia o resultado. Depois, cada mudança local (módulo marcado, atividade, perfil) é
 * enviada após uma pequena pausa, juntando várias mudanças num envio só.
 */

import { accountService } from "./AccountService";
import {
  type LearningProgress,
  learningProgressStore,
  mergeProgress,
  sameProgress,
} from "./LearningProgressStore";

const DEBOUNCE_MS = 1200;

let activeKey: string | null = null;
let unsubscribe: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastSent: LearningProgress | null = null;

async function push(key: string): Promise<void> {
  const current = learningProgressStore().get(key);
  if (lastSent && sameProgress(current, lastSent)) return;
  try {
    lastSent = await accountService().saveProgress(current);
  } catch (err) {
    console.error("Não foi possível salvar o progresso na conta:", err);
  }
}

/** Começa a sincronizar o progresso da conta (chave = e-mail). Idempotente. */
export async function startProgressSync(key: string): Promise<void> {
  if (activeKey === key) return;
  stopProgressSync();
  activeKey = key;

  try {
    const remote = await accountService().getProgress();
    if (activeKey !== key) return;
    const store = learningProgressStore();
    const merged = mergeProgress(store.get(key), remote);
    lastSent = remote;
    store.replace(key, merged);
    await push(key);
  } catch (err) {
    console.error("Não foi possível carregar o progresso da conta:", err);
  }

  if (activeKey !== key) return;
  unsubscribe = learningProgressStore().subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void push(key), DEBOUNCE_MS);
  });
}

/** Para a sincronização (ao sair da conta). */
export function stopProgressSync(): void {
  unsubscribe?.();
  unsubscribe = null;
  if (timer) clearTimeout(timer);
  timer = null;
  activeKey = null;
  lastSent = null;
}
