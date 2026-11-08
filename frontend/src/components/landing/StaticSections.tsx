/**
 * Seções de texto fixo da landing (componentes de servidor): Sobre, Bacia do Recôncavo,
 * Tecnologias e Ferramentas e a chamada final.
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { staggerClass } from "@/lib/stagger";

const VALUES = [
  {
    icon: "🎓",
    title: "Formação prática",
    text: "Trilhas técnicas, dados reais e simuladores que encurtam a curva de aprendizagem no setor de óleo, gás e energias.",
  },
  {
    icon: "🔬",
    title: "Pesquisa aplicada",
    text: "Projetos de P&D voltados aos desafios reais dos operadores terrestres e à modelagem geológica de reservatórios.",
  },
  {
    icon: "🌱",
    title: "Transição energética",
    text: "Novos usos do subsolo: CCUS, hidrogênio, armazenamento de gás natural e ar comprimido (CAES).",
  },
];

const RECONCAVO_TOPICS = [
  {
    icon: "🏛️",
    title: "Pioneirismo na história do petróleo",
    text: "Berço da indústria nacional de hidrocarbonetos desde as descobertas pioneiras na década de 1940, formando a base técnica e operacional do país.",
  },
  {
    icon: "🛢️",
    title: "Campos maduros e revitalização onshore",
    text: "Campos terrestres com expressivo volume remanescente, ampla infraestrutura instalada e protagonismo na revitalização por operadoras independentes.",
  },
  {
    icon: "🗺️",
    title: "Território, dados e modelos integrados",
    text: "Organização sistemática de dados abertos da ANP, litologias e parâmetros de reservatório espacializados em ambiente interativo para pesquisa e formação.",
  },
];

const TECH_CARDS = [
  {
    href: "/plataforma#screening",
    icon: "🧪",
    tag: "Decisão & Transição",
    tagClass: "tag-emerald",
    title: "Screening e Novos Usos",
    summary: "Avaliação multicritério (MCDA) para novos usos sustentáveis de reservatórios.",
    description:
      "Avalia a aptidão de reservatórios maduros para CCUS, estocagem de gás natural, hidrogênio (H₂) e CAES. Pondera critérios geológicos, técnicos e filtros Go/No-Go em 8 reservatórios confirmados nos dados da bacia.",
    cta: "Explorar o screening",
  },
  {
    href: "/simulador",
    icon: "🥽",
    tag: "Ambientes Virtuais",
    tagClass: "tag-cyan",
    title: "Realidade Virtual (RV)",
    summary: "Gêmeos digitais 3D interativos para formação prática e simulação operacional.",
    description:
      "Ambientes virtuais fidedignos dos campos terrestres de Quiambina (Bombeio Mecânico com Carta Dinamométrica ao vivo) e Fazenda Mamoeiro (Estação de Gás de alta pressão), permitindo treinar e injetar falhas sem risco físico.",
    cta: "Abrir simuladores RV",
  },
  {
    href: "/plataforma#agente-geologico",
    icon: "🤖",
    tag: "Inteligência Artificial",
    tagClass: "tag-cyan",
    title: "Agentes Inteligentes e Análise",
    summary: "Apoio de IA na exploração técnica de dados e predição de propriedades.",
    description:
      "Agente Geológico com modelos de machine learning para previsão de parâmetros e identificação de análogos, além de assistente técnico interativo. Diferencia consultas introdutórias abertas de análises avançadas com dados próprios.",
    cta: "Conhecer os agentes",
  },
  {
    href: "/plataforma#regulacao",
    icon: "⚖️",
    tag: "Governança & Ritos ANP",
    tagClass: "tag-amber",
    title: "Regulação e Ritos do Setor",
    summary: "Compreensão didática e visual de todo o ciclo regulatório de E&P no Brasil.",
    description:
      "Apresenta a cadeia regulatória oficial: Rodadas de Licitação e Oferta Permanente (OPC), celebração de contratos, exploração, perfuração, reabilitação de campos maduros, declaração de comercialidade e descomissionamento.",
    cta: "Ver fluxo regulatório",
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

export function AboutSection() {
  return (
    <section id="sobre" className="landing-section">
      <div className="container about-grid">
        <div className="about-text reveal">
          <span className="section-tag tag-amber">Quem somos</span>
          <h2 className="landing-title">Um campo escola sem cercas, aberto a quem quer aprender</h2>
          <p className="landing-lead">
            O Campo Escola Digital (PCED) é uma iniciativa do <strong>SENAI CIMATEC</strong> e reúne instituições de
            ensino, centros de pesquisa e operadoras da indústria para transformar dados reais, modelos
            computacionais e experiência de campo em conhecimento acessível sobre os campos maduros terrestres
            (onshore) da Bacia do Recôncavo, impulsionando a inovação, a formação técnica de excelência e a transição energética.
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

export function ReconcavoSection() {
  return (
    <section id="reconcavo" className="landing-section landing-section-alt">
      <div className="container about-grid">
        <div className="about-text reveal">
          <span className="section-tag tag-cyan">Território &amp; Bacia</span>
          <h2 className="landing-title">Bacia do Recôncavo: tradição terrestre e novas oportunidades</h2>
          <p className="landing-lead">
            A Bacia do Recôncavo concentra a história pioneira e as oportunidades estratégicas da produção terrestre de óleo e gás no país.
            O PCED conecta o legado dos campos maduros às novas tecnologias de aproveitamento do subsolo,
            estruturando dados verificáveis de produção, geologia e infraestrutura em um ambiente público de exploração.
          </p>
          <ul className="value-list">
            {RECONCAVO_TOPICS.map((topic) => (
              <li key={topic.title}>
                <span className="value-icon" aria-hidden="true">
                  {topic.icon}
                </span>
                <div>
                  <strong>{topic.title}</strong>
                  <p>{topic.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="reconcavo-actions">
            <Link href="/plataforma#mapa-bacia" className="btn btn-primary">
              Explorar campos no Mapa da Bacia <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
        <figure className="about-media reveal">
          <img
            src="/assets/images/hero_reconcavo.jpg"
            alt="Vista panorâmica da Bacia do Recôncavo destacando relevo e contexto dos campos petrolíferos terrestres"
            loading="lazy"
            decoding="async"
          />
        </figure>
      </div>
    </section>
  );
}

export function TechnologiesSection() {
  return (
    <section id="tecnologias" className="landing-section">
      <span id="plataforma" className="page-top-anchor" aria-hidden="true" />
      <div className="container">
        <header className="landing-section-header reveal">
          <span className="section-tag tag-amber">Frentes Tecnológicas</span>
          <h2 className="landing-title">Tecnologias e ferramentas do PCED</h2>
          <p className="landing-lead">
            Recursos computacionais, simuladores e ferramentas didáticas desenvolvidos para apoiar a aprendizagem,
            a pesquisa aplicada e a tomada de decisão no setor de óleo, gás e transição energética.
          </p>
        </header>
        <div className="feature-grid">
          {TECH_CARDS.map((card, i) => (
            <Link key={card.href} className={`feature-card ${staggerClass(i)}`} href={card.href}>
              <div className="feature-card-header">
                <span className="feature-icon" aria-hidden="true">
                  {card.icon}
                </span>
                <span className={`section-tag feature-card-tag ${card.tagClass}`}>
                  {card.tag}
                </span>
              </div>
              <h3>{card.title}</h3>
              <p className="feature-card-summary">{card.summary}</p>
              <p>{card.description}</p>
              <span className="feature-link">
                {card.cta} <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export const PlatformFeatures = TechnologiesSection;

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
