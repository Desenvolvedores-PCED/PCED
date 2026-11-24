/**
 * Tile de uma camada da ANP: /mapa-anp/camadas/<camada>/<z>/<x>/<y>.
 * Busca a imagem no GeoServer da ANP e devolve pelo próprio site (ver src/lib/anp/tiles.ts).
 */

import { anpTileUrl, findAnpLayer, parseTile, relayAnpImage } from "@/lib/anp/tiles";

export async function GET(_request: Request, ctx: RouteContext<"/mapa-anp/camadas/[camada]/[z]/[x]/[y]">) {
  const { camada, z, x, y } = await ctx.params;
  const layer = findAnpLayer(camada);
  const tile = parseTile(z, x, y);
  if (!layer || !tile) return new Response(null, { status: 404 });
  return relayAnpImage(anpTileUrl(layer, tile.z, tile.x, tile.y));
}
