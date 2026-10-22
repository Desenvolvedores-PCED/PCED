/**
 * Desenho vetorial fixo da Bacia do Recôncavo (viewBox 0 0 800 700).
 *
 * O graben alongado N-S / NE-SW, a Baía de Todos os Santos ao sul e as camadas
 * temáticas (falhas, dutos, área ambiental e blocos de Oferta Permanente).
 * É HTML confiável escrito aqui no código, sem nenhum dado externo, por isso
 * pode ser marcado com raw(). Os marcadores dos campos (que vêm da API) são
 * gerados à parte, com escape, em SvgBasinMap.
 */

import { raw } from "../core/html.js";

/** Id do elemento <g> de cada camada temática, pelo id usado nos botões data-layer. */
export const LAYER_ELEMENT_IDS = {
  faults: "layerFaults",
  pipelines: "layerPipelines",
  environment: "layerEnvironment",
  opc: "layerOpc",
};

export const BASIN_DEFS_AND_LAYERS = raw(`
  <defs>
    <!-- Gradientes para formações geológicas e água -->
    <linearGradient id="bayWaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f2b48" stop-opacity="0.9" />
      <stop offset="100%" stop-color="#08182b" stop-opacity="0.95" />
    </linearGradient>

    <linearGradient id="grabenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#142036" />
      <stop offset="50%" stop-color="#1a2942" />
      <stop offset="100%" stop-color="#121b2c" />
    </linearGradient>

    <linearGradient id="basementGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0d1422" />
      <stop offset="100%" stop-color="#080c14" />
    </linearGradient>

    <!-- Filtros de brilho para os marcadores -->
    <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>

    <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>

  <!-- Fundo geral do embasamento cristalino circundante -->
  <rect width="800" height="700" fill="url(#basementGrad)" />

  <!-- Grade geográfica sutil (coordenadas UTM / graus) -->
  <g stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="4 6">
    <line x1="100" y1="0" x2="100" y2="700" />
    <line x1="250" y1="0" x2="250" y2="700" />
    <line x1="400" y1="0" x2="400" y2="700" />
    <line x1="550" y1="0" x2="550" y2="700" />
    <line x1="700" y1="0" x2="700" y2="700" />

    <line x1="0" y1="120" x2="800" y2="120" />
    <line x1="0" y1="240" x2="800" y2="240" />
    <line x1="0" y1="360" x2="800" y2="360" />
    <line x1="0" y1="480" x2="800" y2="480" />
    <line x1="0" y1="600" x2="800" y2="600" />
  </g>

  <!-- Polígono estrutural do graben da Bacia do Recôncavo -->
  <path id="basinPolygon" d="
    M 380,60
    C 430,70 510,120 540,190
    C 570,250 560,340 540,410
    C 520,470 480,540 440,610
    C 390,660 330,670 290,640
    C 250,600 240,520 250,450
    C 260,370 270,300 290,220
    C 310,140 340,70 380,60 Z"
    fill="url(#grabenGrad)"
    stroke="rgba(245, 158, 11, 0.35)"
    stroke-width="2"
    stroke-dasharray="8 4"
  />

  <!-- Compartimentos geológicos (anotações estruturais) -->
  <g id="geologicalLabels" opacity="0.45" font-family="var(--font-mono)" font-size="11" fill="#94a3b8" letter-spacing="1">
    <text x="370" y="140">COMPARTIMENTO NORTE</text>
    <text x="440" y="320">COMPARTIMENTO CENTRAL</text>
    <text x="280" y="560">COMPARTIMENTO SUL</text>
    <text x="50" y="660" font-size="10">DATUM: SIRGAS 2000 | BACIA DO RECÔNCAVO (ONSHORE)</text>
  </g>

  <!-- Falhas geológicas principais (camada "faults") -->
  <g id="layerFaults" class="gis-layer">
    <!-- Falha de Salvador (borda leste mestra) -->
    <path d="M 540,160 Q 570,300 520,460 T 420,620"
          fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.75" />
    <text x="545" y="380" fill="#ef4444" font-size="10" font-family="var(--font-mono)" transform="rotate(78 545 380)">FALHA DE SALVADOR (BORDA LESTE)</text>

    <!-- Falha de Mata-Catu -->
    <path d="M 330,190 Q 420,310 470,440"
          fill="none" stroke="#f97316" stroke-width="1.8" stroke-dasharray="4 2" opacity="0.65" />
    <text x="360" y="270" fill="#f97316" font-size="9" font-family="var(--font-mono)">FALHA DE MATA-CATU</text>

    <!-- Falha de Maragogipe (borda oeste) -->
    <path d="M 270,180 Q 240,340 230,520"
          fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3" opacity="0.6" />
    <text x="180" y="360" fill="#ef4444" font-size="9" font-family="var(--font-mono)" transform="rotate(86 180 360)">FALHA DE MARAGOGIPE (BORDA OESTE)</text>
  </g>

  <!-- Área marinha: Baía de Todos os Santos e Ilha de Itaparica -->
  <g id="layerGeography">
    <path d="
      M 210,540
      C 260,530 320,550 360,590
      C 390,620 410,650 430,700
      L 150,700
      L 150,580 Z"
      fill="url(#bayWaterGrad)"
      stroke="rgba(6, 182, 212, 0.4)"
      stroke-width="1.5"
    />
    <text x="240" y="630" fill="rgba(34, 211, 238, 0.6)" font-size="12" font-weight="600" font-family="var(--font-display)">BAÍA DE TODOS OS SANTOS</text>

    <!-- Ilha de Itaparica -->
    <path d="M 270,610 C 290,600 300,630 280,660 C 265,650 260,630 270,610 Z"
          fill="#18273d" stroke="rgba(34, 211, 238, 0.5)" stroke-width="1" />
    <text x="268" y="635" fill="#94a3b8" font-size="8" font-family="var(--font-sans)">Ilha de Itaparica</text>

    <!-- Costa de Salvador -->
    <path d="M 370,620 Q 400,630 420,680 L 450,700 L 410,700 Z" fill="#18273d" />
    <circle cx="395" cy="640" r="4" fill="#fbbf24" />
    <text x="405" y="644" fill="#ffffff" font-weight="700" font-size="11" font-family="var(--font-sans)">Salvador</text>
  </g>

  <!-- Malha de dutos: oleodutos e gasodutos (camada "pipelines") -->
  <g id="layerPipelines" class="gis-layer">
    <!-- Gasoduto tronco Pojuca-Camaçari-Salvador -->
    <path d="M 420,340 L 430,410 L 390,480 L 410,580 L 395,640"
          fill="none" stroke="#06b6d4" stroke-width="3" stroke-linecap="round" opacity="0.8" />

    <!-- Oleoduto Água Grande / Taquipe / Candeias / RLAM (Mataripe) -->
    <path d="M 440,370 L 390,450 L 360,480 L 330,530"
          fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.8" />

    <text x="445" y="440" fill="#06b6d4" font-size="9" font-family="var(--font-mono)">GASODUTO TRONCO</text>
    <text x="315" y="490" fill="#f59e0b" font-size="9" font-family="var(--font-mono)">OLEODUTO MATARIPE</text>
  </g>

  <!-- Áreas ambientais / manguezais sensíveis (camada "environment") -->
  <g id="layerEnvironment" class="gis-layer">
    <path d="M 310,530 Q 340,545 360,535 T 390,570"
          fill="none" stroke="#10b981" stroke-width="5" opacity="0.3" stroke-linecap="round" />
    <text x="240" y="525" fill="#34d399" font-size="8" font-family="var(--font-sans)">Área de Preservação / Manguezal (APA BTS)</text>
  </g>

  <!-- Blocos de Oferta Permanente da ANP (camada "opc") -->
  <g id="layerOpc" class="gis-layer">
    <rect x="420" y="160" width="80" height="60"
          fill="rgba(139, 92, 246, 0.15)" stroke="rgba(139, 92, 246, 0.6)" stroke-width="1.5" stroke-dasharray="4 2" />
    <text x="425" y="180" fill="#c4b5fd" font-size="9" font-family="var(--font-mono)">BLOCO REC-T-128</text>
    <text x="425" y="195" fill="#a78bfa" font-size="7" font-family="var(--font-sans)">Oferta Permanente ANP</text>
  </g>
`);
