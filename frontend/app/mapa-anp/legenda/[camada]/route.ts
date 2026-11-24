/**
 * Ícone de legenda de uma camada da ANP: /mapa-anp/legenda/<camada>.
 * Busca no GeoServer da ANP e devolve pelo próprio site (ver src/lib/anp/tiles.ts).
 */

import { anpLegendSourceUrl, findAnpLayer, relayAnpImage } from "@/lib/anp/tiles";

export async function GET(_request: Request, ctx: RouteContext<"/mapa-anp/legenda/[camada]">) {
  const { camada } = await ctx.params;
  const layer = findAnpLayer(camada);
  if (!layer) return new Response(null, { status: 404 });
  return relayAnpImage(anpLegendSourceUrl(layer));
}
