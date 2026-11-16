/**
 * Content-Security-Policy do site, montada a cada requisição com um nonce novo.
 *
 * Com 'strict-dynamic', só rodam scripts que carregam o nonce (os do Next/React, que o
 * framework marca sozinho) e os que eles carregarem depois (ex.: o widget do Turnstile).
 * Um invasor que consiga injetar HTML não consegue executar script, porque não sabe o
 * nonce, que muda a cada página servida.
 *
 * Em desenvolvimento o React precisa de 'unsafe-eval' (mensagens de erro detalhadas) e de
 * estilos inline (recarga a quente); em produção nada disso é liberado.
 */

import { UNITY_FRAME_ORIGINS } from "@/lib/unity";

/** Origem do CAPTCHA (Cloudflare Turnstile), carregado sob demanda pelo chat. */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * Servidores de imagens (tiles) do mapa real: OpenStreetMap e satélite da Esri. As camadas da
 * ANP vêm do próprio site ('self'; ver src/lib/anp/tiles.ts).
 */
export const MAP_TILE_ORIGINS = ["https://tile.openstreetmap.org", "https://server.arcgisonline.com"];

/** Nonce aleatório de 128 bits em base64 (gerado pelo Web Crypto, disponível no proxy). */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

/**
 * Política completa para um nonce.
 * @param nonce valor gerado por {@link createNonce}
 * @param dev se é o servidor de desenvolvimento
 */
export function buildCsp(nonce: string, dev = false): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      TURNSTILE_ORIGIN,
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": dev ? ["'self'", "'unsafe-inline'"] : ["'self'", `'nonce-${nonce}'`],
    "img-src": ["'self'", "data:", "blob:", ...MAP_TILE_ORIGINS],
    "font-src": ["'self'"],
    "connect-src": ["'self'", TURNSTILE_ORIGIN, ...(dev ? ["ws:"] : [])],
    "frame-src": [TURNSTILE_ORIGIN, ...UNITY_FRAME_ORIGINS],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!dev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}
