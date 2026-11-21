"use client";

/**
 * Seção "Mapa Interativo da Bacia do Recôncavo" (#mapa-bacia).
 *
 * Junta as peças do SIG: filtros por tipo e por método de elevação, botões de camadas,
 * lista rápida de campos com o contador, o mapa em si e a gaveta de detalhes.
 *
 * O MapExplorer não sabe como o mapa é desenhado: conversa com ele só pelas props de
 * MapViewProps. Há duas vistas — o mapa real (LeafletBasinMap, padrão) e o esquemático em SVG
 * (SvgBasinMap, o único com as camadas temáticas) — e outra (ex.: OpenLayers + QGIS Server)
 * entraria do mesmo jeito.
 */

import { useCallback, useMemo, useState } from "react";

import { LegalButton } from "@/components/platform/PlatformButtons";
import { ALL, FieldFilter } from "@/domain/map/FieldFilter";
import type { AnpFeatureInfo, AnpSearchResponse, AnpSearchResult } from "@/domain/map/anpLayers";
import { type AnpQueryStatus, MAP_LAYERS, type MapLayerId } from "@/domain/map/MapView";
import type { Field, FieldType } from "@/types/api";

import { type AnpDrawerState, AnpFeatureDrawer } from "./AnpFeatureDrawer";
import { AnpSearch } from "./AnpSearch";
import { FieldDrawer } from "./FieldDrawer";
import { LeafletBasinMap } from "./LeafletBasinMap";
import { SvgBasinMap } from "./SvgBasinMap";

type MapMode = "real" | "schematic";

const MAP_MODES: { value: MapMode; label: string }[] = [
  { value: "real", label: "Mapa Real" },
  { value: "schematic", label: "Esquemático" },
];

/** Classe do selo de tipo na lista rápida. */
const TYPE_BADGES: Record<FieldType, string> = {
  oleo: "badge-oil",
  gas: "badge-gas",
  transicao: "badge-transition",
  opc: "badge-opc",
};

const CATEGORY_PILLS: { value: string; label: string; dot?: string }[] = [
  { value: ALL, label: "Todos" },
  { value: "oleo", label: "Óleo", dot: "dot-oil" },
  { value: "gas", label: "Gás Natural", dot: "dot-gas" },
  { value: "transicao", label: "CCUS / Transição", dot: "dot-ccus" },
  { value: "opc", label: "Oferta Permanente", dot: "dot-opc" },
];

const METHOD_PILLS: { value: string; label: string }[] = [
  { value: ALL, label: "Todos os Métodos" },
  { value: "BM", label: "BM (Bombeio Mecânico)" },
  { value: "BCP", label: "BCP (Cavidades)" },
  { value: "BCS", label: "BCS (Centrífugo)" },
  { value: "GasLift", label: "Gas Lift" },
  { value: "GasStation", label: "Estação de Gás" },
];

const LEGEND = [
  { dot: "dot-oil", label: "Óleo Terrestre (BM, BCP, BCS)" },
  { dot: "dot-gas", label: "Gás Natural & Condensado" },
  { dot: "dot-ccus", label: "Piloto CCUS / Reservatório Transição" },
  { dot: "dot-opc", label: "Setores em Oferta Permanente (ANP)" },
];

interface PillGroupProps {
  label: string;
  pills: { value: string; label: string; dot?: string }[];
  selected: string;
  onSelect: (value: string) => void;
}

/** Grupo de "pílulas" de filtro (só uma ativa por vez). */
function PillGroup({ label, pills, selected, onSelect }: PillGroupProps) {
  return (
    <div className="filter-group">
      <span className="filter-group-label">{label}</span>
      <div className="category-pills" role="group" aria-label={label}>
        {pills.map((pill) => (
          <button
            key={pill.value}
            type="button"
            className={`category-pill${selected === pill.value ? " active" : ""}`}
            aria-pressed={selected === pill.value}
            onClick={() => onSelect(pill.value)}
          >
            {pill.dot && <span className={`legend-dot ${pill.dot}`} aria-hidden="true" />}
            {pill.dot ? ` ${pill.label}` : pill.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function MapExplorer({ fields }: { fields: Field[] }) {
  const [filter, setFilter] = useState(() => new FieldFilter());
  const [layers, setLayers] = useState<ReadonlySet<MapLayerId>>(
    () => new Set(MAP_LAYERS.filter((layer) => layer.defaultVisible).map((layer) => layer.id)),
  );
  const [mode, setMode] = useState<MapMode>("real");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [anpDrawer, setAnpDrawer] = useState<AnpDrawerState | null>(null);
  const [highlight, setHighlight] = useState<AnpSearchResult | null>(null);

  const visibleIds = useMemo(
    () => new Set(fields.filter((field) => filter.matches(field)).map((field) => field.id)),
    [fields, filter],
  );
  const selected = fields.find((field) => field.id === selectedId) ?? null;

  const select = (fieldId: string) => {
    setSelectedId(fieldId);
    setDrawerOpen(true);
  };

  // Clique no mapa real: a gaveta da ANP abre já carregando e recebe o resultado ou o erro
  // Item escolhido na busca: destaque no mapa e gaveta já com os dados devolvidos pela busca
  const pickSearchResult = (result: AnpSearchResult, response: Pick<AnpSearchResponse, "fonte">) => {
    setHighlight(result);
    setAnpDrawer({ status: "ok", info: { itens: [result], indisponiveis: [], fonte: response.fonte } });
  };

  const showAnpFeatures = useCallback(
    (info: AnpFeatureInfo | null, status: AnpQueryStatus, error?: string) => {
      if (status === "loading") setAnpDrawer({ status: "loading" });
      else if (status === "error")
        setAnpDrawer({ status: "error", message: error ?? "Não foi possível consultar a ANP." });
      else if (info) setAnpDrawer({ status: "ok", info });
    },
    [],
  );

  const toggleLayer = (id: MapLayerId) =>
    setLayers((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section id="mapa-bacia" className="platform-section">
      <div className="section-header">
        <div className="section-header-row">
          <div>
            <span className="section-tag tag-amber">Solução Espacial Integrada (SIG)</span>
            <h2 className="section-title">Mapa Interativo da Bacia do Recôncavo</h2>
            <p className="section-subtitle">
              Selecione as categorias no sumário lateral. O mapa responde imediatamente destacando os campos
              produtores e infraestruturas correspondentes. Clique em qualquer área para abrir os dados do BI
              da ANP, acervo científico e entrevistas.
            </p>
          </div>
          <div className="section-header-actions">
            <LegalButton className="btn btn-outline btn-sm">Isenção Técnica de Dados</LegalButton>
          </div>
        </div>
      </div>

      {/* Layout do SIG: sumário lateral + mapa */}
      <div className="map-dashboard-layout">
        <aside className="map-sidebar">
          <div className="map-sidebar-title">
            <h3>Sumário por Categorias</h3>
            <span className="counter-badge" aria-live="polite">
              {filter.active ? `${visibleIds.size} de ${fields.length} campos` : `${fields.length} ativos`}
            </span>
          </div>

          <PillGroup
            label="Tipo de Fluido / Uso"
            pills={CATEGORY_PILLS}
            selected={filter.category}
            onSelect={(value) => setFilter((f) => f.withCategory(value))}
          />
          <PillGroup
            label="Método de Elevação Artificial"
            pills={METHOD_PILLS}
            selected={filter.method}
            onSelect={(value) => setFilter((f) => f.withMethod(value))}
          />

          {/* Lista rápida dos campos (não é afetada pelos filtros) */}
          <div className="filter-group filter-group-grow">
            <span className="filter-group-label">Campos &amp; Áreas da Bacia</span>
            <div className="fields-quick-list">
              {fields.map((field) => (
                <button
                  key={field.id}
                  type="button"
                  className={`field-quick-item${selectedId === field.id ? " active" : ""}`}
                  onClick={() => select(field.id)}
                >
                  <span className="field-quick-info">
                    <span className="field-quick-name">{field.nome}</span>
                    <span className="field-quick-meta">
                      {field.operador} • {field.municipio}
                    </span>
                  </span>
                  <span className="field-quick-badges">
                    <span className={`badge ${TYPE_BADGES[field.tipo] ?? TYPE_BADGES.oleo}`}>
                      {field.tipo.toUpperCase()}
                    </span>
                    <span className="badge badge-method">{field.metodoElevacao}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="map-canvas-container">
          <div className="map-toolbar">
            {mode === "real" && (
              <div className="map-toolbar-group map-toolbar-search">
                <AnpSearch
                  onPick={pickSearchResult}
                  onClear={() => setHighlight(null)}
                  hasHighlight={highlight !== null}
                />
              </div>
            )}
            <div className="map-toolbar-group" role="group" aria-label="Vista do mapa">
              <span className="map-toolbar-label">VISTA:</span>
              {MAP_MODES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`map-layer-btn${mode === item.value ? " active" : ""}`}
                  aria-pressed={mode === item.value}
                  onClick={() => setMode(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {mode === "schematic" && (
              <div className="map-toolbar-group" role="group" aria-label="Camadas do mapa">
                <span className="map-toolbar-label">CAMADAS:</span>
                {MAP_LAYERS.map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    className={`map-layer-btn${layers.has(layer.id) ? " active" : ""}`}
                    aria-pressed={layers.has(layer.id)}
                    onClick={() => toggleLayer(layer.id)}
                  >
                    {layer.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {mode === "real" ? (
            <div className="gis-real-wrapper">
              <LeafletBasinMap
                fields={fields}
                visibleIds={visibleIds}
                layers={layers}
                highlightedId={selectedId}
                onSelect={select}
                onAnpFeatures={showAnpFeatures}
                highlight={highlight}
              />
            </div>
          ) : (
            <div className="gis-svg-wrapper">
              <SvgBasinMap
                fields={fields}
                visibleIds={visibleIds}
                layers={layers}
                highlightedId={selectedId}
                onSelect={select}
              />
            </div>
          )}

          <div className="map-legend">
            <div className="map-legend-title">Convenções Cartográficas</div>
            {LEGEND.map((item) => (
              <div key={item.dot} className="map-legend-item">
                <span className={`legend-dot ${item.dot}`} aria-hidden="true" /> {item.label}
              </div>
            ))}
            {mode === "real" && (
              <div className="map-legend-item map-legend-note">
                Camadas oficiais da ANP (bacias, blocos, sísmica, campos, dutos e poços): ligue e desligue no
                botão de camadas, no canto do mapa. Clique no mapa para ver os dados.
              </div>
            )}
          </div>
        </div>
      </div>

      <FieldDrawer field={drawerOpen ? selected : null} onClose={() => setDrawerOpen(false)} />
      <AnpFeatureDrawer state={anpDrawer} onClose={() => setAnpDrawer(null)} />
    </section>
  );
}
