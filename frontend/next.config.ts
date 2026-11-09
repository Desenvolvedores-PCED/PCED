/**
 * Configuração do Next.js.
 *
 * - /api (e, no desenvolvimento, /admin) são repassados ao Django: o navegador fala só com
 *   a origem do site, sem CORS, e o endereço do Django nunca vai para o cliente.
 * - Os endereços antigos (pced.html, rv.html, index.html) redirecionam para as rotas novas.
 * - Cabeçalhos de segurança fixos em todas as respostas (a CSP com nonce fica no proxy.ts).
 * - Cache Components fica desligado: a CSP com nonce exige renderização dinâmica, e o shell
 *   estático do Cache Components não tem acesso ao nonce (ver guia de CSP do Next).
 */

import type { NextConfig } from "next";

import { backendUrl, isProduction } from "./src/lib/env";

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
    : []),
];

const CLIENT_HINT_HEADERS = [
  { key: "Accept-CH", value: "Sec-CH-Prefers-Color-Scheme" },
  { key: "Critical-CH", value: "Sec-CH-Prefers-Color-Scheme" },
  { key: "Vary", value: "Sec-CH-Prefers-Color-Scheme, Cookie" },
];

// Raiz do projeto = esta pasta (o Next não sobe para procurar outro package-lock.json)
const PROJECT_ROOT = process.cwd();

const nextConfig: NextConfig = {
  turbopack: { root: PROJECT_ROOT },
  outputFileTracingRoot: PROJECT_ROOT,
  // Gera .next/standalone (servidor Node enxuto) usado pela imagem Docker (frontend/Dockerfile)
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // As rotas do Django terminam em "/" (ex.: /api/rv-access/). Sem isto, o Next tiraria a
  // barra com um redirect antes do repasse — e um POST redirecionado se perde.
  skipTrailingSlashRedirect: true,
  // Em desenvolvimento, o site também funciona aberto por http://127.0.0.1:3000 (sem isto, o
  // Next bloqueia os scripts de desenvolvimento e os botões param de responder)
  allowedDevOrigins: ["127.0.0.1"],

  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Pede ao navegador o tema do sistema (Client Hint) para a página já nascer no tema certo
      { source: "/((?!api|_next).*)", headers: CLIENT_HINT_HEADERS },
    ];
  },

  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/pced.html", destination: "/plataforma", permanent: true },
      { source: "/rv.html", destination: "/simulador", permanent: true },
    ];
  },

  async rewrites() {
    const backend = backendUrl();
    return [
      // O ":path*" perde a barra final; a regra com "/" vem antes para preservá-la (o Django
      // redirecionaria /api/x para /api/x/ e o navegador entraria em laço; um POST daria 500)
      { source: "/api/:path*/", destination: `${backend}/api/:path*/` },
      { source: "/api/:path*", destination: `${backend}/api/:path*` },
      // O admin do Django mora no próprio servidor da API em produção; aqui só facilita o dev
      ...(isProduction
        ? []
        : [
            { source: "/admin/:path*/", destination: `${backend}/admin/:path*/` },
            { source: "/admin/:path*", destination: `${backend}/admin/:path*` },
            { source: "/static/admin/:path*", destination: `${backend}/static/admin/:path*` },
          ]),
    ];
  },
};

export default nextConfig;
