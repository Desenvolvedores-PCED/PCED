"use client";

/**
 * Painel lateral do mapa: busca por nome (bacia, campo, poço, bloco, reservatório...), abas de
 * modalidade com contadores, filtro de bacia, filtros detalhados da modalidade, chips dos filtros
 * ativos e a lista de resultados agrupada.
 *
 * O estado (texto, aba, bacia e filtros) fica com o MapExplorer, guardado na URL; aqui só o
 * texto que está sendo digitado é local, e vai para a busca 300 ms depois da última tecla.
 * Escolher um resultado destaca o item no mapa (a gaveta abre ao clicar no destaque).
 */

import { type KeyboardEvent, useEffect, useId, useState } from "react";

import {
  type AnpFiltersResponse,
  type AnpSearchItem,
  anpFiltersUrl,
  SEARCH_MAX_CHARS,
} from "@/domain/map/anpLayers";
import {
  ALL_TAB,
  activeChips,
  clearFilters,
  DEFAULT_BASIN,
  hasFilters,
  itemKey,
  moveActive,
  type SearchState,
  visibleGroups,
} from "@/domain/map/anpSearch";

import { LayerFilters } from "./LayerFilters";
import { ModalityTabs } from "./ModalityTabs";
import { listboxId, optionId, SearchResults } from "./SearchResults";
import { type SearchView, useJson } from "./useAnpApi";

const DEBOUNCE_MS = 300;
const FILTERS_ERROR = "Não foi possível carregar os filtros da ANP.";

interface MapSearchPanelProps {
  state: SearchState;
  onChange: (state: SearchState) => void;
  search: SearchView;
  highlightKey: string | null;
  hoveredKey: string | null;
  onSelect: (item: AnpSearchItem) => void;
  onHover: (key: string | null) => void;
  onClearHighlight: () => void;
}

export function MapSearchPanel({
  state,
  onChange,
  search,
  highlightKey,
  hoveredKey,
  onSelect,
  onHover,
  onClearHighlight,
}: MapSearchPanelProps) {
  const idPrefix = `busca${useId().replace(/[^\w]/g, "")}`;

  // Texto digitado: vai para a busca depois de uma pausa; muda junto se a busca mudar por fora
  const [text, setText] = useState(state.q);
  const [syncedQ, setSyncedQ] = useState(state.q);
  if (state.q !== syncedQ) {
    setSyncedQ(state.q);
    setText(state.q);
  }
  useEffect(() => {
    if (text.trim() === state.q.trim()) return;
    const timer = window.setTimeout(() => onChange({ ...state, q: text }), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, state, onChange]);

  // Filtros da aba (ou só a lista de bacias, em "Todos")
  const filters = useJson<AnpFiltersResponse>(
    anpFiltersUrl(state.tab === ALL_TAB ? "bacias" : state.tab, state.bacia),
    FILTERS_ERROR,
    true,
  );
  const defs = state.tab !== ALL_TAB && filters.data ? filters.data.filtros : [];
  const basins = filters.data?.bacias ?? filters.previous?.bacias ?? [];
  const chips = activeChips(state, state.tab === ALL_TAB ? {} : { [state.tab]: defs });

  const groups = search.response ? visibleGroups(search.response.grupos, state.tab) : [];
  const items = groups.flatMap((group) => group.itens);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const activeIndex = items.findIndex((item) => itemKey(item) === activeKey);
  const active = activeIndex >= 0 ? items[activeIndex]! : null;

  const clearText = () => {
    setText("");
    if (state.q) onChange({ ...state, q: "" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = moveActive(activeIndex, event.key === "ArrowDown" ? 1 : -1, items.length);
      const item = items[next];
      setActiveKey(item ? itemKey(item) : null);
      if (item) document.getElementById(optionId(idPrefix, item))?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter" && active) {
      event.preventDefault();
      onSelect(active);
    } else if (event.key === "Escape") {
      // Primeiro limpa o texto; com o campo vazio, tira o destaque do mapa
      if (text) clearText();
      else onClearHighlight();
    }
  };

  const total = search.response?.grupos.reduce((sum, group) => sum + group.total, 0);

  return (
    <aside className="map-sidebar map-search-panel" aria-label="Busca nas camadas da ANP">
      <div className="map-sidebar-title">
        <h3>Explorar a ANP</h3>
        {total !== undefined && <span className="counter-badge">{total.toLocaleString("pt-BR")} itens</span>}
      </div>

      <div className="map-search-box" role="search">
        <svg className="map-search-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 2a8 8 0 0 1 6.32 12.9l5.39 5.4-1.41 1.4-5.4-5.39A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" />
        </svg>
        <input
          className="map-search-input"
          type="search"
          role="combobox"
          aria-label="Buscar nas camadas da ANP"
          aria-autocomplete="list"
          aria-expanded={items.length > 0}
          aria-controls={groups.map((group) => listboxId(idPrefix, group.modalidade)).join(" ") || undefined}
          aria-activedescendant={active ? optionId(idPrefix, active) : undefined}
          placeholder="Buscar bacia, campo, poço, bloco, reservatório…"
          maxLength={SEARCH_MAX_CHARS}
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          onKeyDown={onKeyDown}
        />
        {text && (
          <button type="button" className="map-search-clear" aria-label="Limpar busca" onClick={clearText}>
            ×
          </button>
        )}
      </div>

      <div className="filter-group">
        <label className="filter-group-label" htmlFor={`${idPrefix}-bacia`}>
          Bacia
        </label>
        <select
          id={`${idPrefix}-bacia`}
          className="map-filter-input"
          value={state.bacia}
          onChange={(event) => onChange({ ...state, bacia: event.currentTarget.value })}
        >
          {[...new Set([DEFAULT_BASIN, state.bacia, ...basins])].map((basin) => (
            <option key={basin} value={basin}>
              {basin}
            </option>
          ))}
        </select>
      </div>

      <ModalityTabs
        tab={state.tab}
        groups={search.response?.grupos}
        onChange={(tab) => onChange({ ...state, tab })}
      />

      {state.tab !== ALL_TAB && (
        <details className="map-filters-box" open>
          <summary className="filter-group-label">Filtros</summary>
          {filters.loading && (
            <p className="drawer-status" role="status">
              <span className="drawer-spinner" aria-hidden="true" /> Carregando os filtros…
            </p>
          )}
          {filters.error && (
            <p className="drawer-status drawer-status-warning" role="alert">
              {filters.error}
            </p>
          )}
          {defs.length > 0 && (
            <LayerFilters modality={state.tab} defs={defs} state={state} onChange={onChange} />
          )}
        </details>
      )}

      {hasFilters(state) && (
        <div className="map-chips" aria-label="Filtros ativos" role="group">
          {chips.map((chip) => (
            <button
              key={chip.names.join(",")}
              type="button"
              className="map-chip"
              aria-label={`Remover filtro ${chip.label}`}
              onClick={() => {
                const filtersLeft = { ...state.filters };
                for (const name of chip.names) delete filtersLeft[name];
                onChange({
                  ...state,
                  filters: filtersLeft,
                  bacia: chip.names.includes("bacia") ? DEFAULT_BASIN : state.bacia,
                });
              }}
            >
              {chip.label} <span aria-hidden="true">×</span>
            </button>
          ))}
          <button type="button" className="map-chip-clear" onClick={() => onChange(clearFilters(state))}>
            Limpar filtros
          </button>
        </div>
      )}

      <div className="map-results-area" aria-busy={search.loading}>
        {search.invalid && (
          <p className="drawer-status" role="status">
            Digite ao menos 2 caracteres para buscar pelo nome.
          </p>
        )}
        {search.loading && (
          <p className="drawer-status" role="status">
            <span className="drawer-spinner" aria-hidden="true" /> Buscando na ANP…
          </p>
        )}
        {search.error && (
          <p className="drawer-status drawer-status-warning" role="alert">
            {search.error}
          </p>
        )}
        {search.response && search.response.indisponiveis.length > 0 && (
          <p className="drawer-status drawer-status-warning">
            Sem resposta da ANP para parte das camadas; os resultados podem estar incompletos.
          </p>
        )}
        {!search.loading &&
          !search.error &&
          !search.invalid &&
          search.response &&
          groups.every((g) => !g.itens.length) && (
            <p className="drawer-status" role="status">
              Nada encontrado{state.q ? ` para “${state.q}”` : ""} com estes filtros.
            </p>
          )}
        <SearchResults
          idPrefix={idPrefix}
          groups={groups.filter((group) => group.itens.length > 0)}
          tab={state.tab}
          activeKey={active ? itemKey(active) : null}
          highlightKey={highlightKey}
          hoveredKey={hoveredKey}
          loadingMore={search.loadingMore}
          moreError={search.moreError}
          onSelect={(item) => {
            setActiveKey(itemKey(item));
            onSelect(item);
          }}
          onHover={onHover}
          onLoadMore={search.loadMore}
          onShowTab={(tab) => onChange({ ...state, tab })}
        />
      </div>
    </aside>
  );
}
