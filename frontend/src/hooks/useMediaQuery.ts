"use client";

/**
 * Hooks de media query do navegador (tamanho de tela, preferência de movimento).
 *
 * Usam useSyncExternalStore: no servidor (e na primeira renderização do cliente) devolvem o
 * valor padrão informado, e logo após a hidratação passam a refletir o navegador — sem erro
 * de hidratação.
 */

import { useCallback, useSyncExternalStore } from "react";

export function useMediaQuery(query: string | undefined, serverValue = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!query) return () => {};
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => (query ? window.matchMedia(query).matches : serverValue),
    () => serverValue,
  );
}

/** Se o usuário pediu "reduzir movimento" no sistema. */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
