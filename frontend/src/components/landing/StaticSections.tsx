/**
 * Seções de texto fixo da landing (componentes de servidor): Sobre, Tecnologias do subsolo,
 * Plataforma e a chamada final.
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { staggerClass } from "@/lib/stagger";

const VALUES = [
  {
    icon: "🎓",
    title: "Formação prática",
    text: "Trilhas técnicas e simuladores que encurtam a curva de aprendizagem.",
  },
  {
    icon: "🔬",
    title: "Pesquisa aplicada",
    text: "Projetos de P&D voltados aos desafios reais dos operadores terrestres.",
  },
  {
    icon: "🌱",
    title: "Transição energética",
    text: "Novos usos do subsolo: CCUS, hidrogênio, armazenamento de gás e CAES.",
  },
];

const RESEARCH = [
  {
    icon: "🛢️",
    title: "Armazenamento geológico de gás",
    text: "Estocagem estratégica de gás natural em reservatórios terrestres depletados e aquíferos profundos, garantindo segurança energética e flexibilidade para o suprimento regional.",
  },
  {
    icon: "⚡",
    title: "Estocagem de Hidrogênio (H₂)",
    text: "Vetor de energia limpa com potencial de armazenamento subterrâneo em grande escala, integrando o excedente eólico e solar do Nordeste para suporte à indústria e à matriz renovável.",
  },
  {
    icon: "🌍",
    title: "Captura e estocagem de CO₂ (CCUS)",
    text: "Confinamento seguro e permanente de dióxido de carbono em reservatórios maduros e formações geológicas confinantes, descarbonizando complexos industriais do Recôncavo e Polo de Camaçari.",
  },
  {
    icon: "💨",
    title: "Armazenamento de ar comprimido (CAES)",
    text: "Tecnologia de Compressed Air Energy Storage em cavidades e aquíferos, permitindo acumular energia mecânica em períodos de alta geração e despachar eletricidade sob demanda.",
  },
  {
    icon: "🌱",
    title: "Transição energética no subsolo",
    text: "Reaproveitamento de campos terrestres maduros, infraestrutura de poços existentes e conhecimento geológico acumulado para acelerar rotas de baixo carbono e sustentabilidade energética.",
  },
];

const FEATURES = [
  {
    href: "/plataforma#mapa-bacia",
    icon: "🗺️",
    title: "Mapa da Bacia",
    text: "Campos, dutos, falhas e áreas de proteção com dados oficiais do BI da ANP.",
    cta: "Abrir mapa",
  },
  {
    href: "/simulador",
    icon: "🥽",
    title: "Simuladores em RV",
    text: "Gêmeos digitais de bombeio mecânico e estação de gás com telemetria em tempo real.",
    cta: "Abrir simulador",
  },
  {
    href: "/plataforma#modulos",
    icon: "📘",
    title: "Módulos de formação",
    text: "Onze eixos temáticos, da operação de poço ao inventário de gases de efeito estufa.",
    cta: "Ver módulos",
  },
  {
    href: "/plataforma#screening",
    icon: "🧪",
    title: "Screening de novos usos",
    text: "Compare CCUS, hidrogênio, gás e CAES com pesos que você mesmo define.",
    cta: "Simular",
  },
];

export function AboutSection() {
  return (
    <section id="sobre" className="landing-section">
      <div className="container about-grid">
        <div className="about-text reveal">
          <span className="section-tag tag-amber">Quem somos</span>
          <h2 className="landing-title">Um campo escola sem cercas, aberto a quem quer aprender</h2>
          <p className="landing-lead">
            O Campo Escola Digital é uma iniciativa do <strong>SENAI CIMATEC</strong> e reúne instituições de
            ensino, centros de pesquisa e operadoras da indústria para transformar dados reais, modelos
            computacionais e experiência de campo em conhecimento acessível sobre os campos maduros terrestres
            (onshore) da Bacia do Recôncavo, impulsionando a inovação e a formação técnica de excelência.
          </p>
          <ul className="value-list">
            {VALUES.map((value) => (
              <li key={value.title}>
                <span className="value-icon" aria-hidden="true">
                  {value.icon}
                </span>
                <div>
                  <strong>{value.title}</strong>
                  <p>{value.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <figure className="about-media reveal">
          <img
            src="/assets/images/team_research.jpg"
            alt="Equipe de pesquisa do SENAI CIMATEC analisando modelos geológicos e operacionais onshore em laboratório de ponta"
            loading="lazy"
            decoding="async"
          />
        </figure>
      </div>
    </section>
  );
}

export function ResearchSection() {
  return (
    <section id="pesquisa" className="landing-section landing-section-alt">
      <div className="container">
        <header className="landing-section-header reveal">
          <span className="section-tag tag-cyan">Tecnologias do subsolo</span>
          <h2 className="landing-title">Informações sobre tecnologias do subsolo</h2>
          <p className="landing-lead">
            O aproveitamento do subsolo terrestre da Bacia do Recôncavo impulsiona novos vetores sustentáveis
            e a transição energética.
          </p>
        </header>
        <div className="research-grid">
          {RESEARCH.map((item, i) => (
            <article key={item.title} className={`research-card ${staggerClass(i)}`}>
              <span className="research-icon" aria-hidden="true">
                {item.icon}
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PlatformFeatures() {
  return (
    <section id="plataforma" className="landing-section">
      <div className="container">
        <header className="landing-section-header reveal">
          <span className="section-tag tag-amber">A plataforma</span>
          <h2 className="landing-title">Tudo o que você encontra lá dentro</h2>
          <p className="landing-lead">
            Ferramentas públicas para estudar, simular e decidir com base em dados.
          </p>
        </header>
        <div className="feature-grid">
          {FEATURES.map((feature, i) => (
            <Link key={feature.href} className={`feature-card ${staggerClass(i)}`} href={feature.href}>
              <span className="feature-icon" aria-hidden="true">
                {feature.icon}
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
              <span className="feature-link">
                {feature.cta} <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="landing-section">
      <div className="container">
        <div className="cta-banner reveal">
          <div>
            <h2>Pronto para explorar o Campo Escola Digital?</h2>
            <p>Acesse o mapa, os simuladores e os módulos de formação. É aberto e gratuito.</p>
          </div>
          <Link href="/plataforma" className="btn btn-primary btn-lg">
            Acessar a plataforma <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
