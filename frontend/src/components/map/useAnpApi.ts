"use client";

/**
 * Ganchos do painel do mapa: o estado da busca guardado na URL da página e as chamadas à API
 * da ANP (busca, filtros e detalhe de um item), com cancelamento (AbortController) a cada troca.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import type { AnpSearchResponse } from "@/domain/map/anpLayers";
import {
  appendPage,
  canSearch,
  parseSearchState,
  type SearchState,
  searchUrl,
  serializeSearchState,
} from "@/domain/map/anpSearch";

// ---------------------------------------------------------------------------
// Estado da busca na URL (?busca=candeias&aba=pocos&pocos.categoria=pioneiro)
// ---------------------------------------------------------------------------

const URL_EVENT = "pced:map-search";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_EVENT, onChange);
  };
}

const currentSearch = () => window.location.search;
// No servidor (e na hidratação) a busca começa vazia; o navegador troca logo em seguida
const serverSearch = () => "";

/** Estado da busca lido da URL e a função que o troca (sem recarregar nem criar histórico). */
export function useSearchState(): [SearchState, (next: SearchState) => void] {
  const search = useSyncExternalStore(subscribe, currentSearch, serverSearch);
  const state = useMemo(() => parseSearchState(search), [search]);
  const setState = useCallback((next: SearchState) => {
    const { pathname, hash, search: current } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${serializeSearchState(next, current)}${hash}`,
    );
    window.dispatchEvent(new Event(URL_EVENT));
  }, []);
  return [state, setState];
}

// ---------------------------------------------------------------------------
// Chamadas à API
// ---------------------------------------------------------------------------

export async function getJson<T>(url: string, signal: AbortSignal, fallbackError: string): Promise<T> {
  const response = await fetch(url, { signal });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? fallbackError);
  return body as T;
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export interface Fetched<T> {
  data: T | null;
  /** Último resultado de um endereço anterior (para não piscar enquanto carrega). */
  previous: T | null;
  error: string | null;
  loading: boolean;
}

/** Respostas que não mudam durante a visita (opções de filtros, detalhe de um item). */
const memory = new Map<string, unknown>();

/** GET de JSON por endereço; null não busca nada. `remember` guarda a resposta na memória. */
export function useJson<T>(url: string | null, fallbackError: string, remember = false): Fetched<T> {
  const [state, setState] = useState<{ url: string | null; data: T | null; error: string | null }>({
    url: null,
    data: null,
    error: null,
  });
  const known = url !== null && remember && memory.has(url);

  useEffect(() => {
    if (!url || known) return;
    const controller = new AbortController();
    getJson<T>(url, controller.signal, fallbackError)
      .then((data) => {
        if (remember) memory.set(url, data);
        setState({ url, data, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({ url, data: null, error: errorMessage(error, fallbackError) });
      });
    return () => controller.abort();
  }, [url, known, fallbackError, remember]);

  if (!url) return { data: null, previous: null, error: null, loading: false };
  if (known) return { data: memory.get(url) as T, previous: null, error: null, loading: false };
  if (state.url !== url) return { data: null, previous: state.data, error: null, loading: true };
  return { data: state.data, previous: null, error: state.error, loading: false };
}

const SEARCH_ERROR = "Não foi possível buscar na ANP.";

export interface SearchView {
  /** Resposta atual (ou a anterior, enquanto a nova carrega). */
  response: AnpSearchResponse | null;
  loading: boolean;
  error: string | null;
  /** Texto com 1 caractere (ou longo demais): nada é buscado. */
  invalid: boolean;
  loadingMore: boolean;
  moreError: string | null;
  loadMore: () => void;
}

/** Busca da ANP para o estado do painel, com "Carregar mais" (próximas páginas da aba). */
export function useAnpSearch(state: SearchState): SearchView {
  const invalid = !canSearch(state.q);
  const url = invalid ? null : searchUrl(state);
  const first = useJson<AnpSearchResponse>(url, SEARCH_ERROR);
  const [more, setMore] = useState<{ url: string | null; page: number; response: AnpSearchResponse | null }>({
    url: null,
    page: 1,
    response: null,
  });
  const [moreStatus, setMoreStatus] = useState<{
    url: string | null;
    loading: boolean;
    error: string | null;
  }>({
    url: null,
    loading: false,
    error: null,
  });

  const current = more.url === url && more.response ? more.response : first.data;
  const page = more.url === url ? more.page : 1;

  const loadMore = useCallback(() => {
    if (!url || !current) return;
    const controller = new AbortController();
    setMoreStatus({ url, loading: true, error: null });
    getJson<AnpSearchResponse>(searchUrl(state, page + 1), controller.signal, SEARCH_ERROR)
      .then((next) => {
        setMore({
          url,
          page: page + 1,
          response: { ...current, grupos: appendPage(current.grupos, next.grupos) },
        });
        setMoreStatus({ url, loading: false, error: null });
      })
      .catch((error: unknown) =>
        setMoreStatus({ url, loading: false, error: errorMessage(error, SEARCH_ERROR) }),
      );
  }, [url, current, page, state]);

  const sameUrl = moreStatus.url === url;
  return {
    response: current ?? first.previous,
    loading: first.loading,
    error: first.error,
    invalid,
    loadingMore: sameUrl && moreStatus.loading,
    moreError: sameUrl ? moreStatus.error : null,
    loadMore,
  };
}
