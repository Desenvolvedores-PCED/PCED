"use client";

/**
 * Mapa real da Bacia do Recôncavo (Leaflet), a implementação de MapView.
 *
 * Fundo em tiles do OpenStreetMap (ruas) ou da Esri (satélite com nomes de lugares), trocado
 * pelo controle no canto do mapa. Por cima, as camadas oficiais do GeoMaps da ANP (bacias,
 * blocos, sísmica, campos, dutos, instalações e poços), desenhadas pelo GeoServer da ANP (WMS)
 * e ligadas/desligadas no mesmo controle.
 *
 * Os resultados da busca do painel são desenhados por cima em GeoJSON (estilo leve), com as
 * camadas da ANP deles esmaecidas; o item em destaque ganha contorno forte (poço: marcador
 * pulsando) e o nome fixo ao lado. Clicar num desenho manda o item por `onFeatureClick`; clicar
 * fora deles consulta /api/anp/info/ naquele ponto. Ver src/domain/map/MapView.ts.
 *
 * O Leaflet mexe em `window` ao ser importado, então só é carregado no navegador. Os dados da
 * ANP nunca entram como HTML (o nome do destaque entra como texto).
 */

import { useEffect, useRef } from "react";
import type { LatLng, Layer, LayerGroup, Map as LeafletMap, PathOptions, TileLayer } from "leaflet";
import type * as Leaflet from "leaflet";

import {
  ANP_ATTRIBUTION,
  ANP_LAYERS,
  anpInfoUrl,
  anpLegendUrl,
  anpTileTemplate,
  type AnpFeatureInfo,
  type AnpSearchItem,
} from "@/domain/map/anpLayers";
import { itemKey } from "@/domain/map/anpSearch";
import type { MapFeatureClick, MapViewProps } from "@/domain/map/MapView";

/** Enquadramento inicial: a Bacia do Recôncavo (sul-oeste e norte-leste). */
const BASIN_BOUNDS: [[number, number], [number, number]] = [
  [-13.05, -38.95],
  [-11.6, -37.85],
];

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI_ATTRIBUTION = "Imagens &copy; Esri, Maxar, Earthstar Geographics";

/** Rótulo de uma camada da ANP no controle: ícone da legenda + nome (textos fixos do código). */
function anpControlLabel(label: string, layerId: string): string {
  return `<span class="anp-layer-label"><img class="anp-legend-icon" src="${anpLegendUrl(layerId)}" alt="" loading="lazy" />${label}</span>`;
}

const ANP_ERROR = "Não foi possível consultar a ANP.";

/** Zoom máximo ao enquadrar o destaque (poço é um ponto: sem limite iria ao zoom 19). */
const HIGHLIGHT_MAX_ZOOM: Record<string, number> = { pocos: 14 };
const HIGHLIGHT_DEFAULT_MAX_ZOOM = 13;
const HIGHLIGHT_PADDING = 40;
/** Opacidade das camadas da ANP que têm resultados desenhados por cima. */
const DIMMED_OPACITY = 0.35;

const RESULT_STYLE: PathOptions = {
  className: "anp-result-shape",
  color: "#fbbf24",
  weight: 1.5,
  fillColor: "#fbbf24",
  fillOpacity: 0.08,
};
const RESULT_HOVER_STYLE: PathOptions = { weight: 4, fillOpacity: 0.3 };
const HIGHLIGHT_STYLE: PathOptions = {
  className: "anp-highlight-shape",
  color: "#22d3ee",
  weight: 4,
  fillColor: "#22d3ee",
  fillOpacity: 0.18,
};

type Callbacks = Pick<MapViewProps, "onFeatureClick" | "onHover">;

/**
 * GeoJSON clicável de um item (o clique não chega ao mapa, que consultaria o ponto). Polígonos
 * e linhas só respondem no contorno (map.css): o interior de uma bacia ou de um campo em destaque
 * deixa o clique chegar ao mapa, que consulta os poços e demais itens daquele ponto.
 */
function drawItem(
  L: typeof Leaflet,
  item: AnpSearchItem,
  highlighted: boolean,
  callbacks: { readonly current: Callbacks },
): Leaflet.GeoJSON | null {
  if (!item.geometria) return null;
  const style = highlighted ? HIGHLIGHT_STYLE : RESULT_STYLE;
  const layer = L.geoJSON(item.geometria, {
    style: () => style,
    bubblingMouseEvents: false,
    pointToLayer: (_feature, latLng) =>
      highlighted
        ? L.marker(latLng, {
            icon: L.divIcon({ className: "anp-highlight-pin", iconSize: [22, 22] }),
            keyboard: false,
            title: item.titulo,
          })
        : L.circleMarker(latLng, {
            ...style,
            // Ponto: clicável por inteiro (o interior de polígonos deixa o clique passar; ver map.css)
            className: "anp-result-shape anp-result-point",
            radius: 6,
            fillOpacity: 0.6,
            bubblingMouseEvents: false,
          }),
  });
  layer.on("click", () => callbacks.current.onFeatureClick({ type: "item", item, highlighted }));
  if (!highlighted) {
    layer.on("mouseover", () => callbacks.current.onHover?.(itemKey(item)));
    layer.on("mouseout", () => callbacks.current.onHover?.(null));
  }
  return layer;
}

/** Nome do destaque fixo acima do desenho (texto, nunca HTML). */
function nameTooltip(L: typeof Leaflet, item: AnpSearchItem, where: LatLng): Leaflet.Tooltip {
  const label = document.createElement("span");
  label.textContent = item.titulo;
  return L.tooltip({
    permanent: true,
    direction: "top",
    className: "anp-highlight-tooltip",
    offset: [0, -10],
  })
    .setLatLng(where)
    .setContent(label);
}

/** Enquadra a caixa do item (poço: zoom limitado). */
function fitItem(L: typeof Leaflet, map: LeafletMap, item: AnpSearchItem) {
  if (!item.bbox) return;
  const [west, south, east, north] = item.bbox;
  const bounds = L.latLngBounds([south, west], [north, east]);
  const maxZoom = HIGHLIGHT_MAX_ZOOM[item.modalidade] ?? HIGHLIGHT_DEFAULT_MAX_ZOOM;
  const fit = map.getBoundsZoom(bounds, false, L.point(HIGHLIGHT_PADDING * 2, HIGHLIGHT_PADDING * 2));
  // Ponto (caixa sem área) ou mapa ainda sem tamanho: vai direto ao zoom máximo
  map.setView(bounds.getCenter(), Number.isFinite(fit) ? Math.min(fit, maxZoom) : maxZoom);
}

/** Tudo o que o mapa desenha e lê fora do React (guardado num ref; o mapa nasce depois do 1º render). */
interface MapState {
  L: typeof Leaflet | null;
  map: LeafletMap | null;
  overlays: ReadonlyMap<string, TileLayer>;
  callbacks: Callbacks;
  results: readonly AnpSearchItem[];
  highlight: AnpSearchItem | null;
  hoveredKey: string | null;
  group: LayerGroup | null;
  byKey: Map<string, Leaflet.GeoJSON>;
  /** Item já enquadrado (só reenquadra quando o destaque muda). */
  fitted: string | null;
}

/** Realça o resultado sob o mouse na lista. */
function syncHover(state: MapState) {
  for (const [key, layer] of state.byKey) {
    const hovered = key === state.hoveredKey;
    layer.setStyle(hovered ? { ...RESULT_STYLE, ...RESULT_HOVER_STYLE } : RESULT_STYLE);
    if (hovered) layer.bringToFront();
  }
}

/** Redesenha resultados e destaque; enquadra só quando o destaque muda. */
function syncDrawing(state: MapState) {
  const { L, map } = state;
  if (!L || !map) return;
  state.group?.remove();
  state.byKey.clear();
  const group = L.layerGroup().addTo(map);
  state.group = group;
  const callbacks = {
    get current() {
      return state.callbacks;
    },
  };

  const current = state.highlight;
  const currentKey = current ? itemKey(current) : null;
  for (const item of state.results) {
    const key = itemKey(item);
    if (key === currentKey) continue;
    const layer = drawItem(L, item, false, callbacks);
    if (layer) {
      group.addLayer(layer);
      state.byKey.set(key, layer);
    }
  }

  // Camadas da ANP com resultados desenhados por cima ficam esmaecidas
  const dimmed = new Set(state.results.map((item) => item.camada));
  for (const layer of ANP_LAYERS) {
    state.overlays.get(layer.id)?.setOpacity(dimmed.has(layer.id) ? DIMMED_OPACITY : (layer.opacity ?? 1));
  }

  if (current) {
    const overlay = state.overlays.get(current.camada);
    if (overlay && !map.hasLayer(overlay)) map.addLayer(overlay);
    const shape = drawItem(L, current, true, callbacks);
    if (shape) group.addLayer(shape);
    if (current.bbox) {
      const [west, , east, north] = current.bbox;
      group.addLayer(nameTooltip(L, current, L.latLng(north, (west + east) / 2)));
    }
    if (state.fitted !== currentKey) fitItem(L, map, current);
  }
  state.fitted = currentKey;
  syncHover(state);
}

export function LeafletBasinMap({
  results,
  highlight,
  hoveredKey = null,
  onHover,
  onFeatureClick,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<MapState>({
    L: null,
    map: null,
    overlays: new Map(),
    callbacks: { onFeatureClick, onHover },
    results,
    highlight,
    hoveredKey,
    group: null,
    byKey: new Map(),
    fitted: null,
  });

  // Cria o mapa uma vez
  useEffect(() => {
    let cancelled = false;

    void import("leaflet").then((L) => {
      if (cancelled || !containerRef.current) return;

      const streets = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      });
      const satellite = L.layerGroup([
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19, attribution: ESRI_ATTRIBUTION },
        ),
        L.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 19 },
        ),
      ]);

      // Camadas da ANP: imagens transparentes do GeoServer da ANP, repassadas pelo site
      const anpOverlays = new Map<string, TileLayer>();
      const overlayLabels: Record<string, Layer> = {};
      for (const layer of ANP_LAYERS) {
        const tiles = L.tileLayer(anpTileTemplate(layer.id), {
          opacity: layer.opacity ?? 1,
          maxZoom: 19,
          attribution: ANP_ATTRIBUTION,
        });
        anpOverlays.set(layer.id, tiles);
        overlayLabels[anpControlLabel(layer.label, layer.id)] = tiles;
      }

      const map = L.map(containerRef.current, {
        layers: [streets, ...ANP_LAYERS.filter((l) => l.defaultVisible).map((l) => anpOverlays.get(l.id)!)],
        scrollWheelZoom: false,
        zoomControl: false,
      });
      // Controles no canto superior direito: os outros cantos têm a barra do destaque, a legenda
      // e o botão flutuante do assistente
      L.control
        .layers({ Mapa: streets, Satélite: satellite }, overlayLabels, { position: "topright" })
        .addTo(map);
      L.control.zoom({ position: "topright" }).addTo(map);
      const state = stateRef.current;
      state.map = map;
      state.L = L;
      state.overlays = anpOverlays;

      // Clique fora dos desenhos: dados da ANP das camadas ligadas naquele ponto
      let pending: AbortController | null = null;
      map.on("click", (event) => {
        // De cima para baixo: poços e campos vêm antes de blocos e sísmica
        const active = ANP_LAYERS.filter(
          (l) => l.queryable && map.hasLayer(anpOverlays.get(l.id)!),
        ).reverse();
        if (!active.length) return;
        // Um clique novo cancela a consulta anterior que ainda não voltou
        pending?.abort();
        const controller = new AbortController();
        pending = controller;
        const report = (click: Omit<Extract<MapFeatureClick, { type: "ponto" }>, "type">) => {
          if (!controller.signal.aborted) state.callbacks.onFeatureClick({ type: "ponto", ...click });
        };
        report({ status: "loading" });

        const { lat, lng } = event.latlng;
        fetch(
          anpInfoUrl(
            active.map((l) => l.id),
            lat,
            lng,
            map.getZoom(),
          ),
          { signal: controller.signal },
        )
          .then(async (response) => {
            const body = await response.json().catch(() => null);
            if (!response.ok) throw new Error(body?.error ?? ANP_ERROR);
            report({ status: "ok", info: body as AnpFeatureInfo });
          })
          .catch((error: unknown) => {
            report({ status: "error", error: error instanceof Error ? error.message : ANP_ERROR });
          });
      });
      map.on("unload", () => pending?.abort());

      map.fitBounds(BASIN_BOUNDS);
      syncDrawing(state);
    });

    const state = stateRef.current;
    return () => {
      cancelled = true;
      state.group = null;
      state.byKey.clear();
      state.fitted = null;
      state.map?.remove();
      state.map = null;
    };
  }, []);

  useEffect(() => {
    stateRef.current.callbacks = { onFeatureClick, onHover };
  }, [onFeatureClick, onHover]);

  useEffect(() => {
    const state = stateRef.current;
    state.results = results;
    state.highlight = highlight;
    syncDrawing(state);
  }, [results, highlight]);

  useEffect(() => {
    const state = stateRef.current;
    state.hoveredKey = hoveredKey;
    syncHover(state);
  }, [hoveredKey]);

  return (
    <div
      ref={containerRef}
      className="leaflet-basin-map"
      role="group"
      aria-label="Mapa real da Bacia do Recôncavo com as camadas da ANP"
    />
  );
}
