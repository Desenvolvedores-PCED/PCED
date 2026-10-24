/**
 * Desenho vetorial fixo da Bacia do Recôncavo (viewBox 0 0 800 700).
 *
 * O graben alongado N-S / NE-SW, a Baía de Todos os Santos ao sul e as camadas temáticas
 * (falhas, dutos, área ambiental e blocos de Oferta Permanente). Só conteúdo escrito aqui no
 * código, sem dado externo; os marcadores dos campos (que vêm da API) ficam em SvgBasinMap.
 */

import type { MapLayerId } from "@/domain/map/MapView";

function layerClass(layers: ReadonlySet<MapLayerId>, id: MapLayerId) {
  return `gis-layer${layers.has(id) ? "" : " hidden"}`;
}

export function BasinDefs() {
  return (
    <defs>
      {/* Gradientes para formações geológicas e água */}
      <linearGradient id="bayWaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0f2b48" stopOpacity="0.9" />
        <stop offset="100%" stopColor="#08182b" stopOpacity="0.95" />
      </linearGradient>

      <linearGradient id="grabenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#142036" />
        <stop offset="50%" stopColor="#1a2942" />
        <stop offset="100%" stopColor="#121b2c" />
      </linearGradient>

      <linearGradient id="basementGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#0d1422" />
        <stop offset="100%" stopColor="#080c14" />
      </linearGradient>

      {/* Filtros de brilho para os marcadores */}
      <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>

      <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
    </defs>
  );
}

/** Mapa base com as camadas temáticas ligadas em `layers`. */
export function BasinDrawing({ layers }: { layers: ReadonlySet<MapLayerId> }) {
  return (
    <>
      <BasinDefs />

      {/* Fundo geral do embasamento cristalino circundante */}
      <rect width="800" height="700" fill="url(#basementGrad)" />

      {/* Grade geográfica sutil (coordenadas UTM / graus) */}
      <g stroke="rgba(255,255,255,0.03)" strokeWidth="1" strokeDasharray="4 6">
        {[100, 250, 400, 550, 700].map((x) => (
          <line key={`x${x}`} x1={x} y1="0" x2={x} y2="700" />
        ))}
        {[120, 240, 360, 480, 600].map((y) => (
          <line key={`y${y}`} x1="0" y1={y} x2="800" y2={y} />
        ))}
      </g>

      {/* Polígono estrutural do graben da Bacia do Recôncavo */}
      <path
        id="basinPolygon"
        d="M 380,60 C 430,70 510,120 540,190 C 570,250 560,340 540,410 C 520,470 480,540 440,610
           C 390,660 330,670 290,640 C 250,600 240,520 250,450 C 260,370 270,300 290,220
           C 310,140 340,70 380,60 Z"
        fill="url(#grabenGrad)"
        stroke="rgba(245, 158, 11, 0.35)"
        strokeWidth="2"
        strokeDasharray="8 4"
      />

      {/* Compartimentos geológicos (anotações estruturais) */}
      <g opacity="0.45" fontFamily="var(--font-mono)" fontSize="11" fill="#94a3b8" letterSpacing="1">
        <text x="370" y="140">
          COMPARTIMENTO NORTE
        </text>
        <text x="440" y="320">
          COMPARTIMENTO CENTRAL
        </text>
        <text x="280" y="560">
          COMPARTIMENTO SUL
        </text>
        <text x="50" y="660" fontSize="10">
          DATUM: SIRGAS 2000 | BACIA DO RECÔNCAVO (ONSHORE)
        </text>
      </g>

      {/* Falhas geológicas principais (camada "faults") */}
      <g className={layerClass(layers, "faults")}>
        {/* Falha de Salvador (borda leste mestra) */}
        <path
          d="M 540,160 Q 570,300 520,460 T 420,620"
          fill="none"
          stroke="#ef4444"
          strokeWidth="2.5"
          strokeDasharray="6 3"
          opacity="0.75"
        />
        <text
          x="545"
          y="380"
          fill="#ef4444"
          fontSize="10"
          fontFamily="var(--font-mono)"
          transform="rotate(78 545 380)"
        >
          FALHA DE SALVADOR (BORDA LESTE)
        </text>

        {/* Falha de Mata-Catu */}
        <path
          d="M 330,190 Q 420,310 470,440"
          fill="none"
          stroke="#f97316"
          strokeWidth="1.8"
          strokeDasharray="4 2"
          opacity="0.65"
        />
        <text x="360" y="270" fill="#f97316" fontSize="9" fontFamily="var(--font-mono)">
          FALHA DE MATA-CATU
        </text>

        {/* Falha de Maragogipe (borda oeste) */}
        <path
          d="M 270,180 Q 240,340 230,520"
          fill="none"
          stroke="#ef4444"
          strokeWidth="2"
          strokeDasharray="5 3"
          opacity="0.6"
        />
        <text
          x="180"
          y="360"
          fill="#ef4444"
          fontSize="9"
          fontFamily="var(--font-mono)"
          transform="rotate(86 180 360)"
        >
          FALHA DE MARAGOGIPE (BORDA OESTE)
        </text>
      </g>

      {/* Área marinha: Baía de Todos os Santos e Ilha de Itaparica */}
      <g>
        <path
          d="M 210,540 C 260,530 320,550 360,590 C 390,620 410,650 430,700 L 150,700 L 150,580 Z"
          fill="url(#bayWaterGrad)"
          stroke="rgba(6, 182, 212, 0.4)"
          strokeWidth="1.5"
        />
        <text
          x="240"
          y="630"
          fill="rgba(34, 211, 238, 0.6)"
          fontSize="12"
          fontWeight="600"
          fontFamily="var(--font-display)"
        >
          BAÍA DE TODOS OS SANTOS
        </text>

        {/* Ilha de Itaparica */}
        <path
          d="M 270,610 C 290,600 300,630 280,660 C 265,650 260,630 270,610 Z"
          fill="#18273d"
          stroke="rgba(34, 211, 238, 0.5)"
          strokeWidth="1"
        />
        <text x="268" y="635" fill="#94a3b8" fontSize="8" fontFamily="var(--font-sans)">
          Ilha de Itaparica
        </text>

        {/* Costa de Salvador */}
        <path d="M 370,620 Q 400,630 420,680 L 450,700 L 410,700 Z" fill="#18273d" />
        <circle cx="395" cy="640" r="4" fill="#fbbf24" />
        <text x="405" y="644" fill="#ffffff" fontWeight="700" fontSize="11" fontFamily="var(--font-sans)">
          Salvador
        </text>
      </g>

      {/* Malha de dutos: oleodutos e gasodutos (camada "pipelines") */}
      <g className={layerClass(layers, "pipelines")}>
        {/* Gasoduto tronco Pojuca-Camaçari-Salvador */}
        <path
          d="M 420,340 L 430,410 L 390,480 L 410,580 L 395,640"
          fill="none"
          stroke="#06b6d4"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* Oleoduto Água Grande / Taquipe / Candeias / RLAM (Mataripe) */}
        <path
          d="M 440,370 L 390,450 L 360,480 L 330,530"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2.5"
          strokeDasharray="6 3"
          opacity="0.8"
        />

        <text x="445" y="440" fill="#06b6d4" fontSize="9" fontFamily="var(--font-mono)">
          GASODUTO TRONCO
        </text>
        <text x="315" y="490" fill="#f59e0b" fontSize="9" fontFamily="var(--font-mono)">
          OLEODUTO MATARIPE
        </text>
      </g>

      {/* Áreas ambientais / manguezais sensíveis (camada "environment") */}
      <g className={layerClass(layers, "environment")}>
        <path
          d="M 310,530 Q 340,545 360,535 T 390,570"
          fill="none"
          stroke="#10b981"
          strokeWidth="5"
          opacity="0.3"
          strokeLinecap="round"
        />
        <text x="240" y="525" fill="#34d399" fontSize="8" fontFamily="var(--font-sans)">
          Área de Preservação / Manguezal (APA BTS)
        </text>
      </g>

      {/* Blocos de Oferta Permanente da ANP (camada "opc") */}
      <g className={layerClass(layers, "opc")}>
        <rect
          x="420"
          y="160"
          width="80"
          height="60"
          fill="rgba(139, 92, 246, 0.15)"
          stroke="rgba(139, 92, 246, 0.6)"
          strokeWidth="1.5"
          strokeDasharray="4 2"
        />
        <text x="425" y="180" fill="#c4b5fd" fontSize="9" fontFamily="var(--font-mono)">
          BLOCO REC-T-128
        </text>
        <text x="425" y="195" fill="#a78bfa" fontSize="7" fontFamily="var(--font-sans)">
          Oferta Permanente ANP
        </text>
      </g>
    </>
  );
}
