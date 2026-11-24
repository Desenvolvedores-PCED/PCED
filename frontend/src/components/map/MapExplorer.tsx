"use client";

/**
 * Seção "Mapa Interativo da Bacia do Recôncavo" (#mapa-bacia).
 *
 * Junta as peças do SIG: o painel lateral (busca, modalidades, filtros e resultados das camadas
 * da ANP, com o estado na URL), o mapa e a gaveta de detalhes.
 *
 * - Escolher um resultado na lista (ou no mapa) destaca o item no mapa, sem abrir a gaveta;
 * - clicar no destaque abre a gaveta com os dados da busca, completados por /api/anp/item/;
 * - clicar em outro ponto consulta a ANP ali e abre a gaveta com o item mais específico;
 * - "Limpar destaque" ou Esc tiram o destaque.
 *
 * A gaveta de todo item traz as seções de produção, operação, acervo e entrevistas. Quando o item
 * é um campo com o mesmo nome de um campo do conteúdo do site (`fields`), ou um poço desse campo,
 * elas usam os dados reais do site; senão, atributos da ANP e conteúdo ilustrativo (com selo).
 *
 * O MapExplorer não sabe como o mapa é desenhado: conversa com ele só pelas props de
 * MapViewProps (hoje o LeafletBasinMap; outro, como OpenLayers + QGIS Server, entraria igual).
 */

import { useCallback, useEffect, useMemo, useState } from "react";

import { LegalButton } from "@/components/platform/PlatformButtons";
import type { FeatureAction } from "@/domain/map/anpFeatures";
import type { AnpFeature, AnpSearchItem } from "@/domain/map/anpLayers";
import { associatedSeedField, itemKey, normalizeName, visibleGroups } from "@/domain/map/anpSearch";
import type { MapFeatureClick } from "@/domain/map/MapView";
import type { Field } from "@/types/api";

import { type AnpDrawerState, AnpFeatureDrawer } from "./AnpFeatureDrawer";
import { ItemExtras } from "./ItemExtras";
import { LeafletBasinMap } from "./LeafletBasinMap";
import { MapSearchPanel } from "./MapSearchPanel";
import { useAnpSearch, useSearchState } from "./useAnpApi";

const SOURCE = "ANP / GeoMaps";

export function MapExplorer({ fields }: { fields: Field[] }) {
  const [search, setSearch] = useSearchState();
  const results = useAnpSearch(search);
  const [highlight, setHighlight] = useState<AnpSearchItem | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<AnpDrawerState | null>(null);
  // "Ver campo" na gaveta: busca o campo e destaca quando ele aparecer nos resultados
  const [pendingName, setPendingName] = useState<string | null>(null);

  const items = useMemo(
    () =>
      results.response ? visibleGroups(results.response.grupos, search.tab).flatMap((g) => g.itens) : [],
    [results.response, search.tab],
  );
  if (pendingName && !results.loading && results.response) {
    setPendingName(null);
    const match = items.find(
      (item) => item.modalidade === "campos" && normalizeName(item.titulo) === pendingName,
    );
    if (match) setHighlight(match);
  }

  // Esc com a gaveta fechada tira o destaque (com ela aberta, o Esc fecha a gaveta)
  useEffect(() => {
    if (!highlight || drawer) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setHighlight(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [highlight, drawer]);

  const source = results.response?.fonte ?? SOURCE;
  const openItem = useCallback(
    (item: AnpFeature) =>
      setDrawer({ status: "ok", info: { itens: [item], indisponiveis: [], fonte: source } }),
    [source],
  );

  const onFeatureClick = useCallback(
    (click: MapFeatureClick) => {
      if (click.type === "item") {
        if (click.highlighted) openItem(click.item);
        else setHighlight(click.item);
      } else if (click.status === "loading") setDrawer({ status: "loading" });
      else if (click.status === "error")
        setDrawer({ status: "error", message: click.error ?? "Não foi possível consultar a ANP." });
      else if (click.info) setDrawer({ status: "ok", info: click.info });
    },
    [openItem],
  );

  const onAction = (action: FeatureAction) => {
    setDrawer(null);
    if (action.type === "campo") {
      setSearch({ ...search, q: action.nome, tab: "campos", filters: {} });
      setPendingName(normalizeName(action.nome));
    } else if (action.type === "pocos-do-campo") {
      setSearch({ ...search, q: "", tab: "pocos", filters: { "pocos.campo": action.nome } });
    } else {
      setSearch({
        q: "",
        tab: action.type === "campos-da-bacia" ? "campos" : "blocos",
        bacia: action.bacia,
        filters: {},
      });
    }
  };

  // Seções de produção, operação, acervo e entrevistas para todo item; com campo do site
  // associado (o próprio campo ou o campo do poço), dados reais e o botão da RV
  const renderExtras = (item: AnpFeature) => (
    <ItemExtras item={item} association={associatedSeedField(item, fields)} />
  );

  const highlightKey = highlight ? itemKey(highlight) : null;

  return (
    <section id="mapa-bacia" className="platform-section">
      <div className="section-header">
        <div className="section-header-row">
          <div>
            <span className="section-tag tag-amber">Solução Espacial Integrada (SIG)</span>
            <h2 className="section-title">Mapa Interativo da Bacia do Recôncavo</h2>
            <p className="section-subtitle">
              Bacias, campos, poços, blocos, sísmica, dutos e instalações vêm das camadas oficiais do GeoMaps
              da ANP. Busque pelo nome (ou pelo reservatório), filtre por tipo e escolha um resultado para
              destacá-lo no mapa; clique no destaque ou em qualquer ponto do mapa para abrir os dados da ANP
              e, quando houver, o acervo científico e as entrevistas do campo.
            </p>
          </div>
          <div className="section-header-actions">
            <LegalButton className="btn btn-outline btn-sm">Isenção Técnica de Dados</LegalButton>
          </div>
        </div>
      </div>

      <div className="map-dashboard-layout">
        <MapSearchPanel
          state={search}
          onChange={setSearch}
          search={results}
          highlightKey={highlightKey}
          hoveredKey={hoveredKey}
          onSelect={setHighlight}
          onHover={setHoveredKey}
          onClearHighlight={() => setHighlight(null)}
        />

        <div className="map-canvas-container">
          {highlight && (
            <div className="map-toolbar">
              <div className="map-toolbar-group">
                <span className="map-toolbar-highlight">
                  Destaque: <strong>{highlight.titulo}</strong>
                </span>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => openItem(highlight)}>
                  Ver dados
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setHighlight(null)}>
                  Limpar destaque
                </button>
              </div>
            </div>
          )}

          <div className="gis-real-wrapper">
            <LeafletBasinMap
              results={items}
              highlight={highlight}
              hoveredKey={hoveredKey}
              onHover={setHoveredKey}
              onFeatureClick={onFeatureClick}
            />
          </div>

          <div className="map-legend">
            <div className="map-legend-item">
              <span className="map-legend-swatch map-legend-result" aria-hidden="true" /> Resultados da busca
            </div>
            <div className="map-legend-item">
              <span className="map-legend-swatch map-legend-highlight" aria-hidden="true" /> Item em destaque
            </div>
            <div className="map-legend-item map-legend-note">
              Camadas oficiais da ANP: ligue e desligue no botão de camadas, no canto do mapa (as que têm
              resultados ficam esmaecidas). Clique no mapa para ver os dados de um ponto.
            </div>
          </div>
        </div>
      </div>

      <AnpFeatureDrawer
        state={drawer}
        onClose={() => setDrawer(null)}
        renderExtras={renderExtras}
        onAction={onAction}
      />
    </section>
  );
}
