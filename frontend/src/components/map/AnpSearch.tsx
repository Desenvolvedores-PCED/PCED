"use client";

/**
 * Busca por nome no mapa: poços, campos, bacias e blocos da ANP na Bacia do Recôncavo.
 *
 * Combobox acessível (ARIA 1.2): o texto vai para /api/anp/busca/ 300 ms depois da última tecla,
 * cancelando a consulta anterior; as sugestões vêm agrupadas por tipo e respondem às setas,
 * Enter e Esc. Escolher uma sugestão chama `onPick` (o MapExplorer destaca e abre a gaveta);
 * o botão × e o Esc com a lista fechada chamam `onClear`. Nomes da ANP entram como texto.
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  type AnpSearchResponse,
  type AnpSearchResult,
  anpSearchUrl,
  SEARCH_MAX_CHARS,
} from "@/domain/map/anpLayers";
import { canSearch, flattenGroups, groupResults, moveActive } from "@/domain/map/anpSearch";

const DEBOUNCE_MS = 300;
const SEARCH_ERROR = "Não foi possível buscar na ANP.";

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; query: string; response: AnpSearchResponse };

interface AnpSearchProps {
  onPick: (result: AnpSearchResult, response: AnpSearchResponse) => void;
  onClear: () => void;
  /** Há um item destacado no mapa (mostra o botão × mesmo com o campo vazio). */
  hasHighlight: boolean;
}

export function AnpSearch({ onPick, onClear, hasHighlight }: AnpSearchProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Texto escolhido numa sugestão: não dispara outra busca
  const pickedRef = useRef<string | null>(null);

  useEffect(() => {
    if (pickedRef.current === query || !canSearch(query)) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setState({ status: "loading" });
      fetch(anpSearchUrl(query), { signal: controller.signal })
        .then(async (response) => {
          const body = await response.json().catch(() => null);
          if (!response.ok) throw new Error(body?.error ?? SEARCH_ERROR);
          setState({ status: "done", query, response: body as AnpSearchResponse });
          setActive(-1);
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setState({ status: "error", message: error instanceof Error ? error.message : SEARCH_ERROR });
        });
    }, DEBOUNCE_MS);
    // Tecla nova antes da resposta: cancela o temporizador e a consulta em andamento
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const groups = useMemo(
    () => (state.status === "done" ? groupResults(state.response.resultados, state.query) : []),
    [state],
  );
  const options = useMemo(() => flattenGroups(groups), [groups]);
  const expanded = open && state.status !== "idle";

  const pick = (result: AnpSearchResult) => {
    if (state.status !== "done") return;
    pickedRef.current = result.titulo;
    setQuery(result.titulo);
    setOpen(false);
    setActive(-1);
    onPick(result, state.response);
  };

  const clear = () => {
    pickedRef.current = null;
    setQuery("");
    setState({ status: "idle" });
    setOpen(false);
    setActive(-1);
    onClear();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();
        setOpen(true);
        setActive((current) => moveActive(current, event.key === "ArrowDown" ? 1 : -1, options.length));
        break;
      case "Enter": {
        const chosen = options[active] ?? (expanded ? options[0] : undefined);
        if (chosen) {
          event.preventDefault();
          pick(chosen);
        }
        break;
      }
      case "Escape":
        event.preventDefault();
        if (expanded) setOpen(false);
        else clear();
        break;
    }
  };

  let message: string | null = null;
  if (state.status === "loading") message = "Buscando na ANP…";
  else if (state.status === "error") message = state.message;
  else if (state.status === "done" && !options.length) message = "Nada encontrado na Bacia do Recôncavo.";
  else if (state.status === "done" && state.response.indisponiveis.length)
    message = "Algumas camadas da ANP não responderam.";

  return (
    <div className="anp-search">
      <svg className="anp-search-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M10 4a6 6 0 1 0 3.87 10.59l4.27 4.27 1.41-1.41-4.27-4.27A6 6 0 0 0 10 4zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />
      </svg>
      <input
        type="search"
        className="anp-search-input"
        role="combobox"
        aria-label="Buscar poço, campo, bacia ou bloco"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${id}-opt-${active}` : undefined}
        placeholder="Buscar poço, campo, bacia ou bloco…"
        autoComplete="off"
        spellCheck={false}
        maxLength={SEARCH_MAX_CHARS}
        value={query}
        onChange={(event) => {
          const value = event.target.value;
          pickedRef.current = null;
          setQuery(value);
          setOpen(true);
          // Texto curto demais: some com as sugestões antigas (a busca só roda com 2+ letras)
          if (!canSearch(value)) setState({ status: "idle" });
        }}
        // Depois de escolher uma sugestão, voltar ao campo não reabre a lista (Esc já limpa)
        onFocus={() => pickedRef.current !== query && setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {(query || hasHighlight) && (
        <button
          type="button"
          className="anp-search-clear"
          aria-label="Limpar busca e destaque"
          onClick={clear}
        >
          <span aria-hidden="true">&times;</span>
        </button>
      )}

      <div className="anp-search-popup" hidden={!expanded}>
        {message && (
          <p className="anp-search-status" role="status">
            {message}
          </p>
        )}
        <div id={listId} role="listbox" aria-label="Sugestões da busca" className="anp-search-list">
          {groups.map((group) => (
            <div key={group.camada} role="group" aria-labelledby={`${id}-grp-${group.camada}`}>
              <div id={`${id}-grp-${group.camada}`} className="anp-search-group" role="presentation">
                {group.label}
              </div>
              {group.options.map(({ result, index }) => (
                <div
                  key={`${result.camada}-${result.titulo}-${index}`}
                  id={`${id}-opt-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className={`anp-search-option${index === active ? " is-active" : ""}`}
                  // mousedown: escolhe antes do blur do campo fechar a lista
                  onMouseDown={(event) => {
                    event.preventDefault();
                    pick(result);
                  }}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className="anp-search-option-title">{result.titulo}</span>
                  <span className="anp-search-option-meta">{result.tipo}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
