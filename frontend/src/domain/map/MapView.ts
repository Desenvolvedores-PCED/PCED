/**
 * Contrato de um mapa da bacia ("interface" MapView).
 *
 * O MapExplorer (busca, lista de campos da ANP, gaveta) conversa com o mapa só por estas props:
 * recebe o andamento da consulta de um clique e manda o item escolhido na busca para destaque.
 * Hoje a implementação é o mapa real em Leaflet (LeafletBasinMap); outra — por exemplo
 * OpenLayers lendo camadas de um QGIS Server via WMS/WFS (ver docs/adr/0004-mapas-qgis-server.md)
 * — entraria sem mexer na busca nem na gaveta: basta um componente que receba as mesmas props.
 */

import type { AnpFeatureInfo, AnpSearchResult } from "./anpLayers";

export type AnpQueryStatus = "loading" | "ok" | "error";

export interface MapViewProps {
  /**
   * Andamento da consulta à ANP de um clique no mapa: "loading" ao começar, depois "ok" com o
   * resultado ou "error" com a mensagem. Quem usa o mapa decide como mostrar (ex.: gaveta).
   */
  onAnpFeatures: (info: AnpFeatureInfo | null, status: AnpQueryStatus, error?: string) => void;
  /**
   * Item escolhido na busca: o mapa desenha a geometria em destaque, enquadra a caixa e liga a
   * camada da ANP correspondente. null remove o destaque.
   */
  highlight?: AnpSearchResult | null;
}
