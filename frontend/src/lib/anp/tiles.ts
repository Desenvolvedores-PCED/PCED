/**
 * Repasse das imagens do GeoServer da ANP (usado só no servidor, pelas rotas /mapa-anp/...).
 *
 * O GeoServer da ANP responde com `Cross-Origin-Resource-Policy: same-origin`, então o
 * navegador não mostra as imagens dele dentro de outro site. Por isso o mapa pede os tiles ao
 * próprio site (/mapa-anp/camadas/<camada>/<z>/<x>/<y>), e o servidor do Next busca na ANP.
 *
 * O repasse é fechado: só as camadas de ANP_LAYERS, sempre em tiles de 256 px do Web Mercator.
 * Ninguém usa o site para pedir à ANP outras camadas, outros formatos ou imagens enormes.
 */

import { ANP_LAYERS, ANP_WMS_URL, type AnpLayer } from "@/domain/map/anpLayers";

export const ANP_TILE_SIZE = 256;
export const ANP_MAX_ZOOM = 19;
/** Metade da largura do mundo no Web Mercator (EPSG:3857), em metros. */
const MERCATOR_HALF = 20037508.342789244;

/**
 * Estilos próprios (SLD) para camadas cujo estilo da ANP não funciona bem sobre o nosso fundo.
 * As bacias da ANP têm preenchimento opaco que esconde o mapa: aqui viram contorno laranja
 * com fundo bem leve. Ao mudar um estilo, aumente ANP_TILES_VERSION (anpLayers.ts).
 */
const CUSTOM_STYLES: Record<string, string> = {
  bacias:
    '<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc">' +
    "<NamedLayer><Name>sisroc:bacias_gishub_db</Name><UserStyle><FeatureTypeStyle><Rule><PolygonSymbolizer>" +
    '<Fill><CssParameter name="fill">#f97316</CssParameter><CssParameter name="fill-opacity">0.1</CssParameter></Fill>' +
    '<Stroke><CssParameter name="stroke">#ea580c</CssParameter><CssParameter name="stroke-width">2</CssParameter></Stroke>' +
    "</PolygonSymbolizer></Rule></FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>",
};

/** Parâmetros de estilo da camada: o SLD próprio, se houver, ou o estilo padrão da ANP. */
function styleParams(layer: AnpLayer): Record<string, string> {
  const sld = CUSTOM_STYLES[layer.id];
  return sld ? { SLD_BODY: sld } : { styles: "" };
}

export function findAnpLayer(id: string): AnpLayer | undefined {
  return ANP_LAYERS.find((layer) => layer.id === id);
}

/** Inteiro decimal sem sinal (rejeita "1e3", "01x", "-1"...). */
function parseIndex(text: string): number | null {
  return /^\d{1,7}$/.test(text) ? Number(text) : null;
}

/** Valida as coordenadas do tile; null se estiverem fora do mundo ou do zoom permitido. */
export function parseTile(z: string, x: string, y: string): { z: number; x: number; y: number } | null {
  const [zi, xi, yi] = [parseIndex(z), parseIndex(x), parseIndex(y)];
  if (zi === null || xi === null || yi === null || zi > ANP_MAX_ZOOM) return null;
  const count = 2 ** zi;
  return xi < count && yi < count ? { z: zi, x: xi, y: yi } : null;
}

/** Caixa do tile em EPSG:3857 (minx, miny, maxx, maxy). */
export function tileBbox(z: number, x: number, y: number): [number, number, number, number] {
  const size = (2 * MERCATOR_HALF) / 2 ** z;
  const minx = -MERCATOR_HALF + x * size;
  const maxy = MERCATOR_HALF - y * size;
  return [minx, maxy - size, minx + size, maxy];
}

/** Endereço do GetMap na ANP para um tile de uma camada. */
export function anpTileUrl(layer: AnpLayer, z: number, x: number, y: number): string {
  const params = new URLSearchParams({
    service: "WMS",
    version: "1.1.1",
    request: "GetMap",
    layers: layer.wms.join(","),
    ...styleParams(layer),
    format: "image/png",
    transparent: "true",
    srs: "EPSG:3857",
    bbox: tileBbox(z, x, y).join(","),
    width: String(ANP_TILE_SIZE),
    height: String(ANP_TILE_SIZE),
  });
  return `${ANP_WMS_URL}?${params}`;
}

/** Endereço do ícone de legenda na ANP (primeira camada do grupo). */
export function anpLegendSourceUrl(layer: AnpLayer): string {
  const params = new URLSearchParams({
    service: "WMS",
    request: "GetLegendGraphic",
    format: "image/png",
    width: "14",
    height: "14",
    layer: layer.wms[0],
    ...(CUSTOM_STYLES[layer.id] ? { SLD_BODY: CUSTOM_STYLES[layer.id] } : {}),
    legend_options: "forceLabels:off;forceTitles:off",
  });
  return `${ANP_WMS_URL}?${params}`;
}

/** Imagens mudam pouco: o navegador guarda por um dia e pode reaproveitar por mais uma semana. */
const IMAGE_CACHE = "public, max-age=86400, stale-while-revalidate=604800";
const TIMEOUT_MS = 15_000;
const MAX_BYTES = 4_000_000;

/**
 * Busca uma imagem na ANP e devolve como resposta do site. Erros viram 502 (sem cache): o
 * GeoServer às vezes responde 200 com um XML de erro, por isso o tipo é conferido.
 */
export async function relayAnpImage(url: string): Promise<Response> {
  try {
    const upstream = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
    const type = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !type.startsWith("image/png")) throw new Error(`ANP ${upstream.status} ${type}`);
    const body = await upstream.arrayBuffer();
    if (body.byteLength > MAX_BYTES) throw new Error("imagem grande demais");
    return new Response(body, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": IMAGE_CACHE,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
