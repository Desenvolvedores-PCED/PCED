"use client";

/**
 * Tema atual (claro/escuro) e a função de alternar, ligados ao ThemeStore.
 * No servidor o tema é "dark" (padrão do layout); no cliente, o real, logo após hidratar.
 */

import { useCallback, useEffect, useSyncExternalStore } from "react";

import { type Theme, themeStore } from "@/services/ThemeStore";

const subscribe = (onChange: () => void) => themeStore().subscribe(onChange);

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(
    subscribe,
    () => themeStore().current,
    () => "dark" as Theme,
  );

  // Reaplica a escolha guardada (se houver) e sincroniza a cor da barra do navegador
  useEffect(() => {
    const store = themeStore();
    store.restore();
    store.apply(store.current);
  }, []);

  const toggle = useCallback(() => themeStore().toggle(), []);
  return [theme, toggle];
}
