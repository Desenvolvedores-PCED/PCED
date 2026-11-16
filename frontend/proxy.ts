/**
 * Proxy do Next (antigo "middleware"): roda antes de cada página.
 *
 * Gera um nonce novo por requisição e aplica a Content-Security-Policy. O Next lê o nonce
 * do cabeçalho da requisição e o coloca sozinho nos scripts do framework; o layout lê o
 * mesmo valor em `x-nonce` para o script de tema. Por isso as páginas são renderizadas
 * dinamicamente (nada de HTML estático em cache com um nonce velho).
 */

import { NextResponse, type NextRequest } from "next/server";

import { buildCsp, createNonce } from "@/lib/security/csp";

export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Páginas apenas: a API (repassada ao Django), arquivos estáticos e imagens (inclusive as
      // camadas da ANP em /mapa-anp) ficam de fora
      source:
        "/((?!api|admin|static|mapa-anp|_next/static|_next/image|favicon.ico|assets|screening-report.css).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
