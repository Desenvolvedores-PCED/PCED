"use client";

/**
 * Usuário cadastrado nesta sessão (ou null), ligado ao SessionUserStore.
 * No servidor e na hidratação é sempre null; logo depois, o valor real.
 */

import { useSyncExternalStore } from "react";

import { type SessionUser, sessionUserStore } from "@/services/SessionUserStore";

const subscribe = (onChange: () => void) => sessionUserStore().subscribe(onChange);

export function useSessionUser(): SessionUser | null {
  return useSyncExternalStore(
    subscribe,
    () => sessionUserStore().current,
    () => null,
  );
}
