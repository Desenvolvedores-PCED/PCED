/**
 * Ferramentas da Área do aluno em pré-visualização, no mesmo espírito dos portais RV da
 * plataforma: os simuladores com a imagem do campo e as ferramentas de análise com uma prévia
 * do que cada uma faz. Todo o conteúdo descreve recursos que já existem na plataforma.
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { ROUTES, simulatorUrl } from "@/lib/routes";

interface Simulator {
  href: string;
  image: string;
  alt: string;
  badge: string;
  title: string;
  desc: string;
  variant: "oil" | "gas";
}

const SIMULATORS: Simulator[] = [
  {
    href: simulatorUrl("quiambina"),
    image: "/assets/images/quiambina_field.jpg",
    alt: "Campo de Quiambina Bombeio Mecânico",
    badge: "RV ÓLEO • BM",
    title: "Quiambina — Bombeio Mecânico",
    desc: "Unidade de bombeio em 3D, controle de SPM e leitura da carta dinamométrica.",
    variant: "oil",
  },
  {
    href: simulatorUrl("mamoeiro"),
    image: "/assets/images/fazenda_mamoeiro.jpg",
    alt: "Fazenda Mamoeiro Gás Natural",
    badge: "RV GÁS • COMPRESSÃO",
    title: "Fazenda Mamoeiro — Estação de Gás",
    desc: "Manifold, separadores e compressores de gás natural com telemetria.",
    variant: "gas",
  },
];

interface AnalysisTool {
  href: string;
  icon: string;
  title: string;
  desc: string;
  /** Prévia do que a ferramenta trabalha (termos que aparecem nela). */
  preview: string[];
  tone: "emerald" | "cyan" | "amber" | "blue";
}

const ANALYSIS_TOOLS: AnalysisTool[] = [
  {
    href: `${ROUTES.platform}#screening`,
    icon: "🧪",
    title: "Screening Multicritério",
    desc: "Pondere critérios e compare novos usos do subsolo.",
    preview: ["CCUS", "H₂", "Gás natural", "CAES"],
    tone: "emerald",
  },
  {
    href: `${ROUTES.platform}#agente-geologico`,
    icon: "🤖",
    title: "Agente Geológico",
    desc: "Estime propriedades de reservatório e gere o relatório.",
    preview: ["Porosidade", "Permeabilidade", "Espessura"],
    tone: "cyan",
  },
  {
    href: ROUTES.regulatory,
    icon: "⚖️",
    title: "Regulação ANP",
    desc: "Percorra o ciclo regulatório de E&P em módulos.",
    preview: ["Oferta", "Exploração", "Produção", "Descomissionamento"],
    tone: "amber",
  },
  {
    href: `${ROUTES.platform}#mapa-bacia`,
    icon: "🗺️",
    title: "Mapa da Bacia",
    desc: "Navegue pelos campos terrestres do Recôncavo.",
    preview: ["Campos", "Fluidos", "Elevação"],
    tone: "blue",
  },
];

export function StudentTools() {
  return (
    <>
      <div className="student-group-header">
        <h3 className="student-group-title">Simuladores em RV</h3>
        <Link href={ROUTES.simulator} className="student-group-link">
          Ver todos os simuladores →
        </Link>
      </div>
      <div className="student-sim-grid">
        {SIMULATORS.map((sim) => (
          <Link
            key={sim.href}
            href={sim.href}
            className={`card-glass student-sim student-sim-${sim.variant}`}
          >
            <div className="student-sim-media">
              <img src={sim.image} alt={sim.alt} width={640} height={320} loading="lazy" />
              <span className={`badge badge-${sim.variant} student-sim-badge`}>{sim.badge}</span>
              <span className="student-sim-play" aria-hidden="true">
                ▶
              </span>
            </div>
            <div className="student-sim-body">
              <h4 className="student-sim-title">{sim.title}</h4>
              <p className="student-sim-desc">{sim.desc}</p>
              <span className="platform-hub-link">Abrir simulação →</span>
            </div>
          </Link>
        ))}
      </div>

      <h3 className="student-group-title">Ferramentas de análise e estudo</h3>
      <div className="student-tool-grid">
        {ANALYSIS_TOOLS.map((tool) => (
          <Link key={tool.title} href={tool.href} className="card-glass student-tool">
            <div className={`student-tool-preview student-tool-${tool.tone}`}>
              <span className="student-tool-icon" aria-hidden="true">
                {tool.icon}
              </span>
              <ul className="student-tool-chips" aria-hidden="true">
                {tool.preview.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="student-sim-body">
              <h4 className="student-sim-title">{tool.title}</h4>
              <p className="student-sim-desc">{tool.desc}</p>
              <span className="platform-hub-link">Abrir →</span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
