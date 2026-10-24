/**
 * Seções de texto fixo da landing (componentes de servidor): Sobre, Linhas de pesquisa,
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
    text: "Projetos de P&D voltados aos desafios reais dos operadores.",
  },
  {
    icon: "🌱",
    title: "Transição energética",
    text: "Novos usos do subsolo: CCUS, hidrogênio e armazenamento de gás.",
  },
];

const RESEARCH = [
  {
    icon: "⚙️",
    title: "Elevação artificial & otimização",
    text: "Diagnóstico de falhas em bombeio mecânico, BCP e gas lift, com análise computacional de cartas dinamométricas.",
  },
  {
    icon: "🌍",
    title: "Armazenamento geológico de CO₂",
    text: "Modelagem de reservatórios depletados e aquíferos profundos para confinar emissões do Polo de Camaçari.",
  },
  {
    icon: "⚡",
    title: "Estocagem de hidrogênio & gás",
    text: "Viabilidade de reservatórios areníticos para dar suporte sazonal à rede renovável do Nordeste.",
  },
  {
    icon: "⚖️",
    title: "Regulação & desenvolvimento",
    text: "Normas da ANP, Oferta Permanente, licenciamento INEMA e extensão da vida útil de ativos terrestres.",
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
          <h2 className="landing-title">Um campo-escola sem cercas, aberto a quem quer aprender</h2>
          <p className="landing-lead">
            O Campo Escola Digital reúne a <strong>Universidade Federal da Bahia (UFBA)</strong> e o{" "}
            <strong>SENAI CIMATEC</strong> para transformar dados, modelos e experiência de campo em
            conhecimento acessível sobre os campos terrestres da Bacia do Recôncavo.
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
            alt="Equipe de pesquisa analisando modelos geológicos em painéis no laboratório"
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
          <span className="section-tag tag-cyan">Linhas de pesquisa</span>
          <h2 className="landing-title">Do poço à transição energética</h2>
          <p className="landing-lead">
            Quatro frentes que atendem desde os desafios imediatos dos operadores independentes até a
            estratégia de longo prazo da Bahia.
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
