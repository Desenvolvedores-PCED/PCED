/**
 * Contrato de um mapa da bacia ("interface" MapView).
 *
 * O MapExplorer (painel de busca e filtros, gaveta) conversa com o mapa só por estas props: manda
 * os resultados da busca, o item em destaque e o item sob o mouse; recebe os cliques (num item
 * desenhado ou num ponto qualquer, consultado na ANP) e o mouse sobre os resultados.
 *
 * Hoje a implementação é o mapa real em Leaflet (LeafletBasinMap): as camadas da ANP vêm em
 * imagens (WMS) e os resultados filtrados são desenhados por cima, em GeoJSON, com a camada da
 * ANP correspondente esmaecida. Outra implementação — por exemplo OpenLayers lendo camadas de um
 * QGIS Server via WMS/WFS (ver docs/adr/0004-mapas-qgis-server.md) — entraria sem mexer no
 * painel nem na gaveta: basta um componente que receba as mesmas props.
 */

import type { AnpFeatureInfo, AnpSearchItem } from "./anpLayers";

export type AnpQueryStatus = "loading" | "ok" | "error";

/** Clique no mapa: num item desenhado (resultado ou destaque) ou num ponto (consulta à ANP). */
export type MapFeatureClick =
  | { type: "item"; item: AnpSearchItem; highlighted: boolean }
  | { type: "ponto"; status: AnpQueryStatus; info?: AnpFeatureInfo; error?: string };

export interface MapViewProps {
  /** Resultados da busca: desenhados em estilo leve (sem o item em destaque). */
  results: readonly AnpSearchItem[];
  /**
   * Item em destaque: contorno forte com preenchimento translúcido (poço: marcador pulsando),
   * nome fixo ao lado, mapa enquadrado e a camada da ANP do item ligada. null remove.
   */
  highlight: AnpSearchItem | null;
  /** Chave (itemKey) do item sob o mouse na lista; o mapa realça o desenho dele. */
  hoveredKey?: string | null;
  /** Mouse sobre um resultado no mapa (null ao sair), para realçar o item na lista. */
  onHover?: (key: string | null) => void;
  /**
   * Cliques: "item" ao clicar num desenho (com `highlighted` no destaque); "ponto" com o
   * andamento da consulta à ANP de um clique fora deles ("loading", depois "ok" ou "error").
   */
  onFeatureClick: (event: MapFeatureClick) => void;
}
