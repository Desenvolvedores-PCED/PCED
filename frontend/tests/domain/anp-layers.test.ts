/**
 * Testes das camadas da ANP no mapa real: configuração (src/domain/map/anpLayers.ts), repasse
 * fechado dos tiles (src/lib/anp/tiles.ts) e a CSP, que não libera o servidor da ANP.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ANP_LAYERS,
  ANP_ORIGIN,
  ANP_TILES_VERSION,
  anpInfoUrl,
  anpLegendUrl,
  anpTileTemplate,
} from "@/domain/map/anpLayers";
import { anpTileUrl, findAnpLayer, parseTile, relayAnpImage, tileBbox } from "@/lib/anp/tiles";
import { buildCsp } from "@/lib/security/csp";

describe("camadas da ANP", () => {
  it("têm ids únicos e liga por padrão bacias, campos e poços", () => {
    const ids = ANP_LAYERS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ANP_LAYERS.filter((l) => l.defaultVisible).map((l) => l.id)).toEqual([
      "bacias",
      "campos",
      "pocos",
    ]);
  });

  it("monta a consulta do clique com o ponto e o zoom", () => {
    const url = new URL(anpInfoUrl(["pocos", "campos"], -12.4658123, -38.4904, 13.4), "http://x");
    expect(url.pathname).toBe("/api/anp/info/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      camadas: "pocos,campos",
      lat: "-12.465812",
      lng: "-38.490400",
      zoom: "13",
    });
  });

  it("pede tiles e legenda ao próprio site", () => {
    // Com a versão no endereço, trocar camada ou estilo não esbarra no cache do navegador
    expect(anpTileTemplate("pocos")).toBe(`/mapa-anp/camadas/pocos/{z}/{x}/{y}?v=${ANP_TILES_VERSION}`);
    expect(anpLegendUrl("pocos")).toBe(`/mapa-anp/legenda/pocos?v=${ANP_TILES_VERSION}`);
  });

  it("a CSP não precisa liberar o servidor da ANP", () => {
    expect(buildCsp("abc")).not.toContain(ANP_ORIGIN);
  });
});

describe("repasse de tiles da ANP", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("aceita só tiles dentro do mundo e do zoom permitido", () => {
    expect(parseTile("12", "1610", "2190")).toEqual({ z: 12, x: 1610, y: 2190 });
    for (const [z, x, y] of [
      ["20", "0", "0"],
      ["2", "4", "0"],
      ["2", "0", "-1"],
      ["1e1", "0", "0"],
      ["3", "1.5", "0"],
      ["3", "", "0"],
    ] as const) {
      expect(parseTile(z, x, y)).toBeNull();
    }
  });

  it("calcula a caixa do tile no Web Mercator", () => {
    const [minx, miny, maxx, maxy] = tileBbox(0, 0, 0);
    expect(minx).toBeCloseTo(-20037508.34, 1);
    expect(maxy).toBeCloseTo(20037508.34, 1);
    expect(maxx).toBeCloseTo(-minx, 1);
    expect(miny).toBeCloseTo(-maxy, 1);
    expect(tileBbox(1, 1, 1)).toEqual([0, -20037508.342789244, 20037508.342789244, 0]);
  });

  it("monta o GetMap só com as camadas conhecidas", () => {
    expect(findAnpLayer("../../etc")).toBeUndefined();
    const url = new URL(anpTileUrl(findAnpLayer("dutos")!, 10, 400, 540));
    expect(url.origin).toBe(ANP_ORIGIN);
    expect(url.searchParams.get("request")).toBe("GetMap");
    expect(url.searchParams.get("layers")).toContain("geoanp:gasodutos_de_transporte");
    expect(url.searchParams.get("width")).toBe("256");
  });

  it("desenha as bacias com estilo próprio e as demais com o estilo da ANP", () => {
    const bacias = new URL(anpTileUrl(findAnpLayer("bacias")!, 8, 100, 136));
    expect(bacias.searchParams.get("layers")).toBe("sisroc:bacias_gishub_db");
    expect(bacias.searchParams.get("SLD_BODY")).toContain("<Stroke>");
    expect(bacias.searchParams.has("styles")).toBe(false);
    const pocos = new URL(anpTileUrl(findAnpLayer("pocos")!, 8, 100, 136));
    expect(pocos.searchParams.get("styles")).toBe("");
    expect(pocos.searchParams.has("SLD_BODY")).toBe(false);
  });

  it("devolve PNG com cache e transforma XML de erro em 502", async () => {
    const png = new Uint8Array([137, 80, 78, 71]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(png, { headers: { "content-type": "image/png" } })),
    );
    const ok = await relayAnpImage("https://geomaps.anp.gov.br/x");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toContain("max-age=86400");
    expect(new Uint8Array(await ok.arrayBuffer())).toEqual(png);

    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("<xml/>", { headers: { "content-type": "application/vnd.ogc.se_xml" } }),
        ),
    );
    expect((await relayAnpImage("https://geomaps.anp.gov.br/x")).status).toBe(502);

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const failed = await relayAnpImage("https://geomaps.anp.gov.br/x");
    expect(failed.status).toBe(502);
    expect(failed.headers.get("cache-control")).toBe("no-store");
  });
});
