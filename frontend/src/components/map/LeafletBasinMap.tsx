"use client";

/**
 * Mapa real da Bacia do Recôncavo (Leaflet) — outra implementação de MapView.
 *
 * Fundo em tiles do OpenStreetMap (ruas) ou da Esri (satélite com nomes de lugares), trocado
 * pelo controle no canto do mapa. Um marcador por campo com latitude/longitude; campos sem
 * coordenadas ficam só no mapa esquemático. As camadas temáticas (falhas, dutos...) ainda não
 * têm dados georreferenciados e por isso são ignoradas aqui.
 *
 * O Leaflet mexe em `window` ao ser importado, então só é carregado no navegador. Nomes dos
 * campos entram como texto (textContent/atributos), nunca como HTML.
 */

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";

import type { MapViewProps } from "@/domain/map/MapView";

/** Enquadramento inicial quando nenhum campo tem coordenadas (Recôncavo baiano). */
const BASIN_CENTER: [number, number] = [-12.35, -38.4];

const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI_ATTRIBUTION = "Imagens &copy; Esri, Maxar, Earthstar Geographics";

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

      const map = L.map(containerRef.current, {
        layers: [streets],
        scrollWheelZoom: false,
        zoomControl: false,
      });
      // Controles no canto superior direito: os outros cantos têm a barra de vista, a legenda e
      // o botão flutuante do assistente
      L.control
        .layers({ Mapa: streets, Satélite: satellite }, undefined, { position: "topright" })
        .addTo(map);
      L.control.zoom({ position: "topright" }).addTo(map);
      mapRef.current = map;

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
