/**
 * Contrato de um mapa de campos ("interface" MapView).
 *
 * O MapExplorer (filtros, lista lateral, gaveta do campo) conversa com o mapa só por estas
 * props. Assim dá para trocar o desenho atual em SVG (SvgBasinMap) por um mapa real — por
 * exemplo OpenLayers lendo camadas de um QGIS Server via WMS/WFS (ver
 * docs/adr/0004-mapas-qgis-server.md) — sem mexer nos filtros nem na gaveta: basta criar
 * outro componente que receba as mesmas props.
 */

import type { Field } from "@/types/api";

/** Camadas temáticas conhecidas (ids dos botões de camada). */
export const MAP_LAYERS = [
  { id: "faults", label: "Falhas Geológicas", defaultVisible: true },
  { id: "pipelines", label: "Dutos & Malha", defaultVisible: true },
  { id: "environment", label: "Manguezal / APA", defaultVisible: true },
  { id: "opc", label: "Blocos OPC", defaultVisible: true },
] as const;

export type MapLayerId = (typeof MAP_LAYERS)[number]["id"];

/** Campo como o mapa precisa (subconjunto do Field da API). */
export type MapField = Pick<Field, "id" | "nome" | "tipo" | "mapX" | "mapY" | "lat" | "lng">;

export interface MapViewProps {
  fields: MapField[];
  /** Campos que passam no filtro (os demais aparecem apagados). */
  visibleIds: ReadonlySet<string>;
  /** Camadas ligadas. */
  layers: ReadonlySet<MapLayerId>;
  /** Campo destacado (aberto na gaveta), ou null. */
  highlightedId: string | null;
  /** Chamado quando o usuário escolhe um campo no mapa. */
  onSelect: (fieldId: string) => void;
}
