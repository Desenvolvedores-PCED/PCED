"use client";

/**
 * Seção "Mapa Interativo da Bacia do Recôncavo" (#mapa-bacia).
 *
 * Junta as peças do SIG: a busca por nome (poços, campos, bacias e blocos da ANP), a lista
 * lateral com os campos de produção da ANP na bacia, o mapa em si e a gaveta de detalhes.
 * Os campos vêm só das camadas oficiais da ANP; quando um deles tem o mesmo nome de um campo
 * do conteúdo do site (`fields`), a gaveta mostra também o acervo, a entrevista e a RV.
 *
 * O MapExplorer não sabe como o mapa é desenhado: conversa com ele só pelas props de
 * MapViewProps (hoje o LeafletBasinMap; outro, como OpenLayers + QGIS Server, entraria igual).
 */

import { useCallback, useEffect, useState } from "react";

import { LegalButton } from "@/components/platform/PlatformButtons";
import { attributeValue } from "@/domain/map/anpFeatures";
import {
  type AnpFeature,
  type AnpFeatureInfo,
  anpFieldsUrl,
  type AnpSearchResponse,
  type AnpSearchResult,
} from "@/domain/map/anpLayers";
import { matchSeedField } from "@/domain/map/anpSearch";
import type { AnpQueryStatus } from "@/domain/map/MapView";
import type { Field } from "@/types/api";

import { type AnpDrawerState, AnpFeatureDrawer } from "./AnpFeatureDrawer";
import { AnpSearch } from "./AnpSearch";
import { FieldExtras } from "./FieldExtras";
import { LeafletBasinMap } from "./LeafletBasinMap";

const FIELDS_ERROR = "Não foi possível carregar os campos da ANP.";

type FieldListState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; response: AnpSearchResponse };

/** Campos de produção da ANP na bacia, para a lista lateral. */
function useAnpFields(): FieldListState {
  const [state, setState] = useState<FieldListState>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch(anpFieldsUrl(), { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) throw new Error(body?.error ?? FIELDS_ERROR);
        setState({ status: "ok", response: body as AnpSearchResponse });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: error instanceof Error ? error.message : FIELDS_ERROR });
      });
    return () => controller.abort();
  }, []);
  return state;
}

/** "Produção • Petrobras" na lista lateral. */
function fieldMeta(item: AnpFeature): string {
  return [attributeValue(item, "ETAPA"), attributeValue(item, "OPERADOR_C")].filter(Boolean).join(" • ");
}

export function MapExplorer({ fields }: { fields: Field[] }) {
  const [anpDrawer, setAnpDrawer] = useState<AnpDrawerState | null>(null);
  const [highlight, setHighlight] = useState<AnpSearchResult | null>(null);
  const anpFields = useAnpFields();

  // Item escolhido na busca ou na lista: destaque no mapa e gaveta já com os dados da busca
  const pick = (result: AnpSearchResult, response: Pick<AnpSearchResponse, "fonte">) => {
    setHighlight(result);
    setAnpDrawer({ status: "ok", info: { itens: [result], indisponiveis: [], fonte: response.fonte } });
  };

  // Clique no mapa: a gaveta da ANP abre já carregando e recebe o resultado ou o erro
  const showAnpFeatures = useCallback(
    (info: AnpFeatureInfo | null, status: AnpQueryStatus, error?: string) => {
      if (status === "loading") setAnpDrawer({ status: "loading" });
      else if (status === "error")
        setAnpDrawer({ status: "error", message: error ?? "Não foi possível consultar a ANP." });
      else if (info) setAnpDrawer({ status: "ok", info });
    },
    [],
  );

  // Campo da ANP com o mesmo nome de um campo do site: acervo, entrevista e RV na gaveta
  const renderExtras = (item: AnpFeature) => {
    if (item.camada !== "campos") return null;
    const field = matchSeedField(fields, item.titulo);
    return field ? <FieldExtras field={field} /> : null;
  };

  return (
    <section id="mapa-bacia" className="platform-section">
      <div className="section-header">
        <div className="section-header-row">
          <div>
            <span className="section-tag tag-amber">Solução Espacial Integrada (SIG)</span>
            <h2 className="section-title">Mapa Interativo da Bacia do Recôncavo</h2>
            <p className="section-subtitle">
              Campos, poços, blocos e bacias vêm das camadas oficiais do GeoMaps da ANP. Busque pelo nome ou
              escolha um campo na lista para destacá-lo no mapa; clique em qualquer ponto do mapa para abrir
              os dados da ANP e, quando houver, o acervo científico e as entrevistas do campo.
            </p>
          </div>
          <div className="section-header-actions">
            <LegalButton className="btn btn-outline btn-sm">Isenção Técnica de Dados</LegalButton>
          </div>
        </div>
      </div>

      {/* Layout do SIG: lista lateral + mapa */}
      <div className="map-dashboard-layout">
        <aside className="map-sidebar" aria-label="Campos da ANP na Bacia do Recôncavo">
          <div className="map-sidebar-title">
            <h3>Campos da ANP</h3>
            {anpFields.status === "ok" && (
              <span className="counter-badge">{anpFields.response.resultados.length} campos</span>
            )}
          </div>

          <div className="filter-group filter-group-grow">
            <span className="filter-group-label">Bacia do Recôncavo</span>
            {anpFields.status === "loading" && (
              <p className="drawer-status" role="status">
                <span className="drawer-spinner" aria-hidden="true" /> Carregando os campos da ANP…
              </p>
            )}
            {anpFields.status === "error" && (
              <p className="drawer-status drawer-status-warning" role="alert">
                {anpFields.message}
              </p>
            )}
            {anpFields.status === "ok" && (
              <div className="fields-quick-list">
                {anpFields.response.resultados.map((item) => {
                  const active = highlight?.camada === item.camada && highlight.titulo === item.titulo;
                  return (
                    <button
                      key={item.titulo}
                      type="button"
                      className={`field-quick-item${active ? " active" : ""}`}
                      aria-pressed={active}
                      onClick={() => pick(item, anpFields.response)}
                    >
                      <span className="field-quick-info">
                        <span className="field-quick-name">{item.titulo}</span>
                        <span className="field-quick-meta">{fieldMeta(item)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        <div className="map-canvas-container">
          <div className="map-toolbar">
            <div className="map-toolbar-group map-toolbar-search">
              <AnpSearch onPick={pick} onClear={() => setHighlight(null)} hasHighlight={highlight !== null} />
            </div>
          </div>

          <div className="gis-real-wrapper">
            <LeafletBasinMap onAnpFeatures={showAnpFeatures} highlight={highlight} />
          </div>

          <div className="map-legend">
            <div className="map-legend-item map-legend-note">
              Camadas oficiais da ANP (bacias, blocos, sísmica, campos, dutos e poços): ligue e desligue no
              botão de camadas, no canto do mapa. Clique no mapa para ver os dados.
            </div>
          </div>
        </div>
      </div>

      <AnpFeatureDrawer state={anpDrawer} onClose={() => setAnpDrawer(null)} renderExtras={renderExtras} />
    </section>
  );
}
