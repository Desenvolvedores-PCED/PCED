"use client";

/**
 * Resultados da busca do mapa, agrupados por modalidade ("Poços (128)"): ícone da legenda da
 * camada, nome, subtítulo e selos. Cada grupo é uma lista de opções controlada pelo campo de
 * busca (combobox): as setas mudam a opção ativa e Enter destaca no mapa.
 */

import type { AnpSearchGroup, AnpSearchItem } from "@/domain/map/anpLayers";
import { anpLegendUrl } from "@/domain/map/anpLayers";
import { ALL_TAB, groupHeading, hasMore, itemKey, modalityLabel } from "@/domain/map/anpSearch";

/** Modalidades com mais de um tipo de item: o tipo vira selo ("Gasoduto de transporte"). */
const TYPED = new Set(["sismica", "dutos", "instalacoes"]);

export function optionId(prefix: string, item: AnpSearchItem): string {
  return `${prefix}-${itemKey(item).replace(/[^\w-]/g, "_")}`;
}

export function listboxId(prefix: string, modality: string): string {
  return `${prefix}-lista-${modality}`;
}

interface SearchResultsProps {
  idPrefix: string;
  groups: readonly AnpSearchGroup[];
  tab: string;
  activeKey: string | null;
  highlightKey: string | null;
  hoveredKey: string | null;
  loadingMore: boolean;
  moreError: string | null;
  onSelect: (item: AnpSearchItem) => void;
  onHover: (key: string | null) => void;
  onLoadMore: () => void;
  onShowTab: (tab: string) => void;
}

export function SearchResults({
  idPrefix,
  groups,
  tab,
  activeKey,
  highlightKey,
  hoveredKey,
  loadingMore,
  moreError,
  onSelect,
  onHover,
  onLoadMore,
  onShowTab,
}: SearchResultsProps) {
  return (
    <div className="map-results">
      {groups.map((group) => {
        const headingId = `${idPrefix}-titulo-${group.modalidade}`;
        return (
          <section key={group.modalidade} className="map-results-group" aria-labelledby={headingId}>
            <h4 id={headingId} className="map-results-heading">
              {groupHeading(group)}
            </h4>
            <ul
              id={listboxId(idPrefix, group.modalidade)}
              role="listbox"
              aria-labelledby={headingId}
              className="map-results-list"
            >
              {group.itens.map((item) => {
                const key = itemKey(item);
                const classes = ["map-result"];
                if (key === activeKey) classes.push("is-active");
                if (key === hoveredKey) classes.push("is-hovered");
                if (key === highlightKey) classes.push("is-highlighted");
                const badges = [...(TYPED.has(item.modalidade) ? [item.tipo] : []), ...item.selos];
                return (
                  <li
                    key={key}
                    id={optionId(idPrefix, item)}
                    role="option"
                    aria-selected={key === highlightKey}
                    className={classes.join(" ")}
                    onClick={() => onSelect(item)}
                    onMouseEnter={() => onHover(key)}
                    onMouseLeave={() => onHover(null)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */}
                    <img className="map-result-icon" src={anpLegendUrl(item.camada)} alt="" loading="lazy" />
                    <span className="map-result-text">
                      <span className="map-result-title">{item.titulo}</span>
                      {item.subtitulo && <span className="map-result-subtitle">{item.subtitulo}</span>}
                      {(badges.length > 0 || item.motivo) && (
                        <span className="map-result-badges">
                          {badges.map((badge) => (
                            <span key={badge} className="map-result-badge">
                              {badge}
                            </span>
                          ))}
                          {item.motivo && (
                            <span className="map-result-badge map-result-reason">{item.motivo}</span>
                          )}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
            {hasMore(group) &&
              (tab === ALL_TAB ? (
                <button
                  type="button"
                  className="map-results-more"
                  onClick={() => onShowTab(group.modalidade)}
                >
                  Ver todos em {modalityLabel(group.modalidade)}
                </button>
              ) : (
                <button
                  type="button"
                  className="map-results-more"
                  onClick={onLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Carregando…" : "Carregar mais"}
                </button>
              ))}
            {moreError && tab !== ALL_TAB && (
              <p className="drawer-status drawer-status-warning" role="alert">
                {moreError}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
