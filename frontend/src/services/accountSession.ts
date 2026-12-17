/**
 * Liga a conta do servidor à interface: atualiza o espelho da sessão (SessionUserStore) e
 * liga ou desliga a sincronização do progresso.
 */

import { type Account, accountService } from "./AccountService";
import { startProgressSync, stopProgressSync } from "./ProgressSync";
import { sessionUserStore } from "./SessionUserStore";

/** Marca a conta como logada na interface e começa a sincronizar o progresso. */
export function applyAccount(account: Account): void {
  sessionUserStore().signIn({ nome: account.nome, perfil: account.perfil, email: account.email });
  void startProgressSync(account.email);
}

/** Confere no servidor quem está logado (ao abrir a página). Falha de rede não desloga. */
export async function refreshAccount(): Promise<void> {
  try {
    const account = await accountService().current();
    if (account) applyAccount(account);
    else {
      stopProgressSync();
      if (sessionUserStore().current) sessionUserStore().signOut();
    }
  } catch (err) {
    console.error("Não foi possível conferir a sessão:", err);
  }
}

/** Encerra a sessão só no navegador (o servidor já a encerrou, ex.: após trocar a senha). */
export function clearAccountSession(): void {
  stopProgressSync();
  sessionUserStore().signOut();
}

/** Sai da conta no servidor e na interface. */
export async function signOutAccount(): Promise<void> {
  stopProgressSync();
  try {
    await accountService().signOut();
  } catch (err) {
    console.error("Não foi possível encerrar a sessão no servidor:", err);
  }
  sessionUserStore().signOut();
}
