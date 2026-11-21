/**
 * Camadas do GeoMaps da ANP mostradas no mapa real da Bacia do Recôncavo.
 *
 * As imagens vêm do GeoServer público da ANP (WMS), repassadas pelo próprio site
 * (app/mapa-anp/...). Os dados de um ponto clicado passam pelo Django (/api/anp/info/), que os
 * filtra e formata; a busca com filtros (/api/anp/busca/, /api/anp/filtros/) e o detalhe de um
 * item (/api/anp/item/) também. As chaves (`id`) são as mesmas de backend/apps/anp/camadas.py.
 */

import type { Geometry } from "geojson";

export const ANP_ORIGIN = "https://geomaps.anp.gov.br";
export const ANP_WMS_URL = `${ANP_ORIGIN}/geoserver/wms`;
export const ANP_ATTRIBUTION =
  'Camadas: <a href="https://geomaps.anp.gov.br/" target="_blank" rel="noopener noreferrer">ANP / GeoMaps</a>';

export interface AnpLayer {
  id: string;
  label: string;
  /** Camadas do GeoServer desenhadas juntas (ex.: todos os tipos de duto). */
  wms: readonly [string, ...string[]];
  /** Ligada ao abrir o mapa. */
  defaultVisible: boolean;
  /** Tem dados ao clicar (consultados em /api/anp/info/). */
  queryable: boolean;
  opacity?: number;
}

/**
 * Versão das imagens das camadas. O navegador guarda tiles e legendas por um dia; ao trocar a
 * camada do GeoServer ou o estilo de alguma camada, aumente este número para que todos baixem
 * as imagens novas em vez de continuar vendo as antigas.
 */
export const ANP_TILES_VERSION = 2;

/** Na ordem de desenho: a primeira fica embaixo. */
export const ANP_LAYERS: readonly AnpLayer[] = [
  {
    id: "bacias",
    label: "Bacias sedimentares",
    // A "basin_view_geoanp" do GeoMaps sai vazia no WMS; esta tem os mesmos contornos
    wms: ["sisroc:bacias_gishub_db"],
    defaultVisible: true,
    queryable: true,
  },
  {
    id: "blocos",
    label: "Blocos exploratórios",
    wms: ["sisroc:block_shp_geoanp"],
    defaultVisible: false,
    queryable: true,
    opacity: 0.85,
  },
  {
    id: "sismica3d",
    label: "Sísmica 3D",
    wms: ["sisroc:sismica3d_view_geoanp"],
    defaultVisible: false,
    queryable: true,
    opacity: 0.7,
  },
  {
    id: "sismica2d",
    label: "Sísmica 2D",
    wms: ["sisroc:sismica2d_view_geoanp"],
    defaultVisible: false,
    queryable: true,
    opacity: 0.7,
  },
  {
    id: "campos",
    label: "Campos de produção",
    wms: ["sisroc:field_shp_geoanp"],
    defaultVisible: true,
    queryable: true,
  },
  {
    id: "dutos",
    label: "Dutos (óleo e gás)",
    wms: [
      "geoanp:oleodutos_de_escoamento",
      "geoanp:oleodutos_de_transferencia",
      "geoanp:oleodutos_de_transporte",
      "geoanp:gasodutos_de_escoamento",
      "geoanp:gasodutos_de_transporte",
    ],
    defaultVisible: false,
    queryable: true,
  },
  {
    id: "instalacoes",
    label: "UPGNs, refinarias e terminais",
    wms: [
      "geoanp:unidade_de_processamento_de_gas_natural",
      "geoanp:refinarias",
      "geoanp:terminais_de_combustiveis_liquidos",
    ],
    defaultVisible: false,
    queryable: true,
  },
  {
    id: "pocos",
    label: "Poços",
    wms: ["sisroc:well_view_geoanp"],
    defaultVisible: true,
    queryable: true,
  },
];

/**
 * Tiles e legenda de uma camada, servidos pelo próprio site (app/mapa-anp/...): o GeoServer da
 * ANP não deixa o navegador exibir as imagens dele em outro site (ver src/lib/anp/tiles.ts).
 */
export function anpTileTemplate(layerId: string): string {
  return `/mapa-anp/camadas/${layerId}/{z}/{x}/{y}?v=${ANP_TILES_VERSION}`;
}

export function anpLegendUrl(layerId: string): string {
  return `/mapa-anp/legenda/${layerId}?v=${ANP_TILES_VERSION}`;
}

/** Atributo de um item da ANP, já formatado pelo Django. */
export interface AnpAttribute {
  /** Nome do atributo na ANP (ex.: "profundidade", "NOM_BACIA"). */
  chave: string;
  rotulo: string;
  valor: string;
}

/** Item devolvido por /api/anp/info/ (clique) e base dos itens da busca. */
export interface AnpFeature {
  /** Camada do mapa (ANP_LAYERS) em que o item é desenhado. */
  camada: string;
  tipo: string;
  titulo: string;
  atributos: AnpAttribute[];
  /** Modalidade da busca e id do detalhe (/api/anp/item/); null quando não há detalhe. */
  modalidade?: string | null;
  id?: string | null;
}

export interface AnpFeatureInfo {
  itens: AnpFeature[];
  indisponiveis: string[];
  fonte: string;
}

/** Endereço da consulta de um clique (as camadas ligadas que têm dados). */
export function anpInfoUrl(layerIds: readonly string[], lat: number, lng: number, zoom: number): string {
  const params = new URLSearchParams({
    camadas: layerIds.join(","),
    lat: lat.toFixed(6),
    lng: lng.toFixed(6),
    zoom: String(Math.round(zoom)),
  });
  return `/api/anp/info/?${params}`;
}

/** Limites do texto da busca (os mesmos do Django). */
export const SEARCH_MIN_CHARS = 2;
export const SEARCH_MAX_CHARS = 60;

/** Caixa [oeste, sul, leste, norte] em graus. */
export type Bbox = [number, number, number, number];

/** Item da busca e do detalhe: o do clique + subtítulo, selos, caixa e geometria simplificada. */
export interface AnpSearchItem extends AnpFeature {
  modalidade: string;
  id: string;
  subtitulo: string;
  selos: string[];
  bbox: Bbox | null;
  geometria: Geometry | null;
  /** Por que o item apareceu, quando não foi pelo nome (ex.: "Reservatório: Sergi"). */
  motivo?: string;
}

/** Resultados de uma modalidade (aba) na busca. */
export interface AnpSearchGroup {
  modalidade: string;
  rotulo: string;
  total: number;
  pagina: number;
  limite: number;
  itens: AnpSearchItem[];
}

export interface AnpSearchResponse {
  grupos: AnpSearchGroup[];
  indisponiveis: string[];
  bacia: string;
  fonte: string;
}

export interface AnpFilterOption {
  valor: string;
  rotulo: string;
  total?: number;
}

/** Filtro de uma modalidade (definido no Django, em apps/anp/filtros.py). */
export interface AnpFilterDef {
  chave: string;
  rotulo: string;
  tipo: "escolha" | "texto" | "intervalo_numero" | "intervalo_data";
  opcoes?: AnpFilterOption[];
  min?: number;
  max?: number;
}

export interface AnpFiltersResponse {
  camada: string;
  rotulo: string;
  bacia: string;
  filtros: AnpFilterDef[];
  bacias: string[];
}

export function anpFiltersUrl(modality: string, basin: string): string {
  return `/api/anp/filtros/?${new URLSearchParams({ camada: modality, bacia: basin })}`;
}

export function anpItemUrl(modality: string, id: string): string {
  return `/api/anp/item/?${new URLSearchParams({ camada: modality, id })}`;
}
