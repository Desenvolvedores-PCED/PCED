/**
 * Fontes do site via next/font: baixadas no build e servidas pelo próprio site.
 * Sem pedidos ao Google em tempo de execução (privacidade e CSP só com 'self').
 * Cada fonte expõe uma variável CSS usada em styles/variables.css.
 */

import { Inter, JetBrains_Mono, Outfit } from "next/font/google";

export const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-outfit",
  display: "swap",
});

/** Classes que definem as três variáveis de fonte (aplicadas no <html>). */
export const fontVariables = [inter.variable, jetbrainsMono.variable, outfit.variable].join(" ");
