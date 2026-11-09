/**
 * Layout raiz: <html>, fontes, CSS global e o tema inicial.
 *
 * O tema vem do servidor (cookie da escolha do usuário ou tema do sistema via Client Hint;
 * ver src/lib/theme.ts): a página já nasce no tema certo, sem "piscar" e sem nenhum script
 * inline — o que mantém a CSP rígida. Ler cookies/cabeçalhos também mantém a renderização
 * dinâmica, exigência da CSP com nonce (o nonce vai para os scripts do Next sozinho).
 */

import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";

import { fontVariables } from "@/lib/fonts";
import { THEME_COLORS, THEME_COOKIE, resolveTheme } from "@/lib/theme";

import "../styles/variables.css";
import "../styles/layout.css";
import "../styles/components.css";
import "../styles/animations.css";
import "../styles/landing.css";
import "leaflet/dist/leaflet.css";
import "../styles/map.css";
import "../styles/simulator.css";
import "../styles/utilities.css";
import "../styles/platform.css";
import "../styles/geoagent.css";
import "../styles/regulatory.css";
import "../styles/student.css";

export const metadata: Metadata = {
  title: {
    default: "Campo Escola Digital — Pesquisa, formação e inovação na Bacia do Recôncavo",
    template: "%s — Campo Escola Digital",
  },
  description:
    "Campo Escola Digital: plataforma aberta de pesquisa e formação em campos maduros terrestres da Bacia " +
    "do Recôncavo, com mapa interativo, simuladores em RV e screening de novos usos do subsolo.",
};

/** Tema da requisição atual. */
async function requestTheme() {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return resolveTheme(cookieStore.get(THEME_COOKIE)?.value, headerList.get("sec-ch-prefers-color-scheme"));
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: THEME_COLORS[await requestTheme()] };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = await requestTheme();

  return (
    // O ThemeStore pode trocar o tema depois (escolha do usuário ou mudança do sistema)
    <html
      lang="pt-BR"
      className={fontVariables}
      data-theme={theme}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>{children}</body>
    </html>
  );
}
