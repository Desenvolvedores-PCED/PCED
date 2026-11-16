"use client";

/**
 * Mapa real da Bacia do Recôncavo (Leaflet) — outra implementação de MapView.
 *
 * Fundo em tiles do OpenStreetMap (ruas) ou da Esri (satélite com nomes de lugares), trocado
 * pelo controle no canto do mapa. Um marcador por campo com latitude/longitude; campos sem
 * coordenadas ficam só no mapa esquemático.
 *
 * Por cima do fundo, as camadas oficiais do GeoMaps da ANP (bacias, blocos, sísmica, campos,
 * dutos, instalações e poços), desenhadas pelo GeoServer da ANP (WMS) e ligadas/desligadas
 * no mesmo controle. Um clique no mapa consulta /api/anp/info/ e mostra, num balão, os dados
 * das camadas ligadas naquele ponto (ver src/domain/map/anpLayers.ts).
 *
 * O Leaflet mexe em `window` ao ser importado, então só é carregado no navegador. Nomes dos
 * campos e os dados da ANP entram como texto (textContent/atributos), nunca como HTML.
 */

import { useEffect, useRef } from "react";
import type { Layer, Map as LeafletMap, Marker } from "leaflet";

import {
  ANP_ATTRIBUTION,
  ANP_LAYERS,
  anpInfoUrl,
  anpLegendUrl,
  anpTileTemplate,
  type AnpFeatureInfo,
} from "@/domain/map/anpLayers";
import type { MapViewProps } from "@/domain/map/MapView";

/** Enquadramento inicial quando nenhum campo tem coordenadas (Recôncavo baiano). */
const BASIN_CENTER: [number, number] = [-12.35, -38.4];

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI_ATTRIBUTION = "Imagens &copy; Esri, Maxar, Earthstar Geographics";

/** Rótulo de uma camada da ANP no controle: ícone da legenda + nome (textos fixos do código). */
function anpControlLabel(label: string, layerId: string): string {
  return `<span class="anp-layer-label"><img class="anp-legend-icon" src="${anpLegendUrl(layerId)}" alt="" loading="lazy" />${label}</span>`;
}

/** Elemento com texto (nunca HTML) para montar o balão. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Conteúdo do balão com o resultado da consulta à ANP. */
function anpPopupContent(info: AnpFeatureInfo): HTMLElement {
  const root = el("div", "anp-popup");
  if (!info.itens.length) {
    root.append(el("p", "anp-popup-empty", "Nada encontrado neste ponto nas camadas ligadas."));
  }
  for (const item of info.itens) {
    const section = el("section", "anp-popup-item");
    section.append(el("div", "anp-popup-type", item.tipo), el("h4", "anp-popup-title", item.titulo));
    const list = el("dl", "anp-popup-attrs");
    for (const { rotulo, valor } of item.atributos) list.append(el("dt", "", rotulo), el("dd", "", valor));
    section.append(list);
    root.append(section);
  }
  if (info.indisponiveis.length) {
    const names = ANP_LAYERS.filter((l) => info.indisponiveis.includes(l.id)).map((l) => l.label);
    root.append(el("p", "anp-popup-warning", `Sem resposta da ANP para: ${names.join(", ")}.`));
  }
  root.append(el("p", "anp-popup-source", `Fonte: ${info.fonte}`));
  return root;
}

function anpPopupMessage(text: string, className = "anp-popup-loading"): HTMLElement {
  const root = el("div", "anp-popup");
  root.append(el("p", className, text));
  return root;
}

export function LeafletBasinMap({ fields, visibleIds, highlightedId, onSelect }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  // Versões mais novas do callback e do filtro, lidas pelo mapa sem precisar recriá-lo
  const onSelectRef = useRef(onSelect);
  const stateRef = useRef({ visibleIds, highlightedId });

  /** Aplica filtro e destaque aos marcadores (só troca classes, sem recriá-los). */
  const syncMarkers = () => {
    const { visibleIds: visible, highlightedId: highlighted } = stateRef.current;
    for (const [id, marker] of markersRef.current) {
      const el = marker.getElement();
      if (!el) continue;
      const dimmed = !visible.has(id);
      el.classList.toggle("is-dimmed", dimmed);
      el.classList.toggle("active-pin", id === highlighted);
      el.setAttribute("aria-pressed", String(id === highlighted));
      el.tabIndex = dimmed ? -1 : 0;
      marker.getTooltip()?.getElement()?.classList.toggle("is-dimmed", dimmed);
    }
  };

  // Cria o mapa e os marcadores (refeito só quando a lista de campos muda)
  useEffect(() => {
    let cancelled = false;
    const markers = markersRef.current;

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
      // Controles no canto superior direito: os outros cantos têm a barra de vista, a legenda e
      // o botão flutuante do assistente
      L.control
        .layers({ Mapa: streets, Satélite: satellite }, overlayLabels, { position: "topright" })
        .addTo(map);
      L.control.zoom({ position: "topright" }).addTo(map);
      mapRef.current = map;

      // Clique no mapa (fora dos marcadores): dados da ANP das camadas ligadas naquele ponto
      let pending: AbortController | null = null;
      map.on("click", (event) => {
        // De cima para baixo: poços e campos aparecem no balão antes de blocos e sísmica
        const active = ANP_LAYERS.filter(
          (l) => l.queryable && map.hasLayer(anpOverlays.get(l.id)!),
        ).reverse();
        if (!active.length) return;
        pending?.abort();
        const controller = new AbortController();
        pending = controller;

        const popup = L.popup({ maxWidth: 320, minWidth: 240, className: "anp-popup-wrapper" })
          .setLatLng(event.latlng)
          .setContent(anpPopupMessage("Consultando a ANP…"))
          .openOn(map);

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
            if (!response.ok) throw new Error(body?.error ?? "Não foi possível consultar a ANP.");
            popup.setContent(anpPopupContent(body as AnpFeatureInfo));
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) return;
            const message = error instanceof Error ? error.message : "Não foi possível consultar a ANP.";
            popup.setContent(anpPopupMessage(message, "anp-popup-warning"));
          });
      });
      map.on("unload", () => pending?.abort());

      // Só campos com coordenadas válidas vão para o mapa real
      const located = fields.flatMap(({ lat, lng, ...field }) =>
        typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)
          ? [{ field, latLng: L.latLng(lat, lng) }]
          : [],
      );

      // O enquadramento vem antes dos marcadores: sem ele o Leaflet ainda não cria os ícones
      if (located.length)
        map.fitBounds(L.latLngBounds(located.map((p) => p.latLng)), { padding: [40, 40], maxZoom: 11 });
      else map.setView(BASIN_CENTER, 9);

      for (const { field, latLng } of located) {
        const label = document.createElement("span");
        label.textContent = field.nome;
        const marker = L.marker(latLng, {
          icon: L.divIcon({ className: `leaflet-field-pin pin-${field.tipo}`, iconSize: [18, 18] }),
          title: field.nome,
          riseOnHover: true,
        })
          .bindTooltip(label, {
            permanent: true,
            direction: "right",
            offset: [10, 0],
            className: "leaflet-field-label",
          })
          .on("click", () => onSelectRef.current(field.id))
          .addTo(map);

        marker.getElement()?.setAttribute("aria-label", `Abrir detalhes de ${field.nome}`);
        markers.set(field.id, marker);
      }
      syncMarkers();
    });

    return () => {
      cancelled = true;
      markers.clear();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [fields]);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    stateRef.current = { visibleIds, highlightedId };
    syncMarkers();
    const active = highlightedId ? markersRef.current.get(highlightedId) : undefined;
    if (active) mapRef.current?.panTo(active.getLatLng());
  }, [visibleIds, highlightedId, fields]);

  return (
    <div
      ref={containerRef}
      className="leaflet-basin-map"
      role="group"
      aria-label="Mapa real da Bacia do Recôncavo com os campos"
    />
  );
}
