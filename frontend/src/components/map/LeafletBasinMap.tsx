"use client";

/**
 * Mapa real da Bacia do Recôncavo (Leaflet), a implementação de MapView.
 *
 * Fundo em tiles do OpenStreetMap (ruas) ou da Esri (satélite com nomes de lugares), trocado
 * pelo controle no canto do mapa. Por cima, as camadas oficiais do GeoMaps da ANP (bacias,
 * blocos, sísmica, campos, dutos, instalações e poços), desenhadas pelo GeoServer da ANP (WMS)
 * e ligadas/desligadas no mesmo controle. Os campos aparecem só pela camada oficial da ANP.
 *
 * Um clique no mapa consulta /api/anp/info/ e repassa o resultado por `onAnpFeatures` (o
 * MapExplorer abre a gaveta). O item escolhido na busca chega por `highlight` e é desenhado
 * numa camada de destaque; ver src/domain/map/anpLayers.ts.
 *
 * O Leaflet mexe em `window` ao ser importado, então só é carregado no navegador. Os dados da
 * ANP nunca entram como HTML.
 */

import { useEffect, useRef } from "react";
import type { Layer, Map as LeafletMap } from "leaflet";
import type * as Leaflet from "leaflet";

import {
  ANP_ATTRIBUTION,
  ANP_LAYERS,
  anpInfoUrl,
  anpLegendUrl,
  anpTileTemplate,
  type AnpFeatureInfo,
  type AnpSearchResult,
} from "@/domain/map/anpLayers";
import type { MapViewProps } from "@/domain/map/MapView";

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

/** Zoom máximo ao enquadrar um item buscado (poço é um ponto: sem limite iria ao zoom 19). */
const HIGHLIGHT_MAX_ZOOM: Record<string, number> = { pocos: 15 };
const HIGHLIGHT_DEFAULT_MAX_ZOOM = 13;
const HIGHLIGHT_PADDING = 40;

/** Desenha o item buscado em destaque, enquadra e liga a camada dele; devolve a camada criada. */
function drawHighlight(
  L: typeof Leaflet,
  map: LeafletMap,
  overlays: ReadonlyMap<string, Layer>,
  item: AnpSearchResult,
): Layer | null {
  const overlay = overlays.get(item.camada);
  if (overlay && !map.hasLayer(overlay)) map.addLayer(overlay);

  const [west, south, east, north] = item.bbox;
  const bounds = L.latLngBounds([south, west], [north, east]);
  const maxZoom = HIGHLIGHT_MAX_ZOOM[item.camada] ?? HIGHLIGHT_DEFAULT_MAX_ZOOM;
  const fit = map.getBoundsZoom(bounds, false, L.point(HIGHLIGHT_PADDING * 2, HIGHLIGHT_PADDING * 2));
  // Ponto (caixa sem área) ou mapa ainda sem tamanho: vai direto ao zoom máximo
  map.setView(bounds.getCenter(), Number.isFinite(fit) ? Math.min(fit, maxZoom) : maxZoom);

  if (!item.geometria) return null;
  return L.geoJSON(item.geometria, {
    interactive: false,
    style: () => ({
      className: "anp-highlight-shape",
      color: "#22d3ee",
      weight: 3,
      fillColor: "#22d3ee",
      fillOpacity: 0.18,
    }),
    pointToLayer: (_feature, latLng) =>
      L.marker(latLng, {
        icon: L.divIcon({ className: "anp-highlight-pin", iconSize: [22, 22] }),
        interactive: false,
        keyboard: false,
      }),
  }).addTo(map);
}

export function LeafletBasinMap({ onAnpFeatures, highlight = null }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  // Versão mais nova do callback, lida pelo mapa sem precisar recriá-lo
  const onAnpFeaturesRef = useRef(onAnpFeatures);
  // Leaflet carregado, camadas da ANP e o destaque da busca (o mapa nasce depois do 1º render)
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const overlaysRef = useRef<ReadonlyMap<string, Layer>>(new Map());
  const highlightRef = useRef(highlight);
  const highlightLayerRef = useRef<Layer | null>(null);

  /** Troca o destaque desenhado pelo atual (nada a fazer se o mapa ainda não existe). */
  const syncHighlight = () => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    highlightLayerRef.current?.remove();
    highlightLayerRef.current = null;
    const item = highlightRef.current;
    if (item) highlightLayerRef.current = drawHighlight(L, map, overlaysRef.current, item);
  };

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
      const anpOverlays = new Map<string, Layer>();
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
      // Controles no canto superior direito: os outros cantos têm a busca, a legenda e o botão
      // flutuante do assistente
      L.control
        .layers({ Mapa: streets, Satélite: satellite }, overlayLabels, { position: "topright" })
        .addTo(map);
      L.control.zoom({ position: "topright" }).addTo(map);
      mapRef.current = map;
      leafletRef.current = L;
      overlaysRef.current = anpOverlays;

      // Clique no mapa: dados da ANP das camadas ligadas naquele ponto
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
        const report = (...args: Parameters<MapViewProps["onAnpFeatures"]>) => {
          if (!controller.signal.aborted) onAnpFeaturesRef.current(...args);
        };
        report(null, "loading");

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
            report(body as AnpFeatureInfo, "ok");
          })
          .catch((error: unknown) => {
            report(null, "error", error instanceof Error ? error.message : ANP_ERROR);
          });
      });
      map.on("unload", () => pending?.abort());

      map.fitBounds(BASIN_BOUNDS);
      syncHighlight();
    });

    return () => {
      cancelled = true;
      highlightLayerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    onAnpFeaturesRef.current = onAnpFeatures;
  }, [onAnpFeatures]);

  useEffect(() => {
    highlightRef.current = highlight;
    syncHighlight();
  }, [highlight]);

  return (
    <div
      ref={containerRef}
      className="leaflet-basin-map"
      role="group"
      aria-label="Mapa real da Bacia do Recôncavo com as camadas da ANP"
    />
  );
}
