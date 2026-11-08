/**
 * Plataforma PCED ("/plataforma"): mapa SIG, portais RV, módulos, regulação, screening e o
 * assistente de IA.
 *
 * Só compõe as seções. O conteúdo da API é buscado no servidor; as partes interativas
 * (mapa, screening, modais, chat) são componentes de cliente que recebem os dados por props.
 * Se o Django estiver fora do ar, a página abre com um aviso e as seções de dados vazias.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { GeoAgentDashboard } from "@/components/geoagent/GeoAgentDashboard";
import { ApiErrorNotice } from "@/components/layout/ApiErrorNotice";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { type NavLink, SiteHeader } from "@/components/layout/SiteHeader";
import { MapExplorer } from "@/components/map/MapExplorer";
import { AuthButton, HeaderAuthButton, LegalButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { RegulatoryTimeline, RvPortals, ThematicModules } from "@/components/platform/PlatformSections";
import { ScreeningSimulator } from "@/components/screening/ScreeningSimulator";
import { ScreeningOverviewDashboard } from "@/components/screening/ScreeningOverviewDashboard";
import { loadSiteContent } from "@/lib/api/server";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Plataforma PCED — Bacia do Recôncavo",
  description:
    "Plataforma integrada de campos terrestres da Bacia do Recôncavo, mapa SIG interativo, acervo público " +
    "de dados da ANP e acesso aos ambientes simulados em RV.",
};

const NAV: NavLink[] = [
  { href: "#mapa-bacia", label: "Mapa" },
  { href: "#portais-rv", label: "Campos RV" },
  { href: "#modulos", label: "Módulos" },
  { href: "#regulacao", label: "Regulação" },
  { href: "#screening", label: "Screening" },
  { href: "#agente-geologico", label: "Agente Geo" },
];

const HUB_ITEMS = [
  {
    href: "#mapa-bacia",
    icon: "🗺️",
    title: "Mapa da Bacia",
    desc: "Campos terrestres, fluidos, métodos de elevação e dados do BI da ANP.",
  },
  {
    href: "#portais-rv",
    icon: "🥽",
    title: "Ambientes em RV",
    desc: "Gêmeos digitais 3D interativos com telemetria e carta dinamométrica.",
  },
  {
    href: "#modulos",
    icon: "📘",
    title: "Módulos Didáticos",
    desc: "11 eixos temáticos, da operação de poço ao inventário de GEE.",
  },
  {
    href: ROUTES.regulatory,
    icon: "⚖️",
    title: "Regulação ANP",
    desc: "8 módulos do rito regulatório, fluxogramas, prazos e relatórios oficiais.",
  },
  {
    href: "#screening",
    icon: "🧪",
    title: "Screening Multicritério",
    desc: "Ponderação de novos usos do subsolo: CCUS, gás, hidrogênio e CAES.",
  },
  {
    href: "#agente-geologico",
    icon: "🤖",
    title: "Agente Geológico",
    desc: "Inteligência artificial para predição de propriedades e relatório técnico.",
  },
];

function Unavailable({ id, title }: { id: string; title: string }) {
  return (
    <section id={id} className="platform-section">
      <div className="section-header">
        <h2 className="section-title">{title}</h2>
      </div>
      <p className="empty-state">Conteúdo indisponível no momento.</p>
    </section>
  );
}

export default async function PlatformPage() {
  const content = await loadSiteContent();
  const data = content.ok ? content.data : null;

  return (
    <PlatformProvider origin="pced" legal={data?.legalInstrument ?? null} assistant>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      {/* Sem mobileQuery: recolhe no hambúrguer sempre que as abas e ações não couberem */}
      <SiteHeader
        variant="platform-header"
        nav={NAV}
        navLabel="Seções da plataforma"
        brand={
          <Link
            href={ROUTES.home}
            className="brand-wrapper"
            title="Ir para a página inicial do Campo Escola Digital"
          >
            <LogoMark />
            <BrandName />
            <span className="brand-context">Plataforma</span>
          </Link>
        }
        actions={
          <>
            <LegalButton
              className="btn-legal-pill btn-open-legal header-legal"
              title="Termo de Autorização e Isenção de Responsabilidade Técnica"
            >
              Termo
            </LegalButton>
            <HeaderAuthButton />
          </>
        }
      />

      <main id="conteudo" className="platform-main">
        <div className="container">
          <h1 className="visually-hidden">Plataforma Campo Escola Digital</h1>

          <section className="platform-hub" aria-label="Painel de exploração das frentes do PCED">
            <div className="platform-hub-header">
              <span className="section-tag tag-cyan">Painel de Exploração Integrado</span>
              <h2 className="section-title">Frentes Tecnológicas &amp; Ferramentas da Plataforma</h2>
            </div>
            <div className="platform-hub-grid">
              {HUB_ITEMS.map((item) => (
                <Link key={item.title} href={item.href} className="platform-hub-card">
                  <span className="platform-hub-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <h3 className="platform-hub-title">{item.title}</h3>
                  <p className="platform-hub-desc">{item.desc}</p>
                  <span className="platform-hub-link">Explorar frente →</span>
                </Link>
              ))}
            </div>
          </section>

          {data ? (
            <MapExplorer fields={data.fields} />
          ) : (
            <Unavailable id="mapa-bacia" title="Mapa Interativo da Bacia do Recôncavo" />
          )}

          <RvPortals />
          <ThematicModules modules={data?.thematicModules ?? null} />
          <RegulatoryTimeline milestones={data?.regulatoryMilestones ?? null} />

          <section id="screening" className="platform-section">
            <div className="section-header">
              <span className="section-tag tag-emerald">Transição Energética &amp; Uso do Subsolo</span>
              <h2 className="section-title">Simulador de Screening Multicritério</h2>
              <p className="section-subtitle">
                Metodologia multicritério de apoio à decisão (MCDA) para ranquear o melhor destino
                dos reservatórios da Bacia do Recôncavo (CCS, EOR-CO2, Hidrogênio, Power-to-Gas, Gás Natural, CAES ou EOR).
                Tecnologias que não atendem aos critérios eliminatórios (Go/No-Go) da literatura são descartadas,
                conforme metodologia de Câmara &amp; Gálvez-Martos (2022).
              </p>
            </div>

            <div className="screening-methodology-note">
              <span className="screening-methodology-icon" aria-hidden="true">💡</span>
              <div className="screening-methodology-copy">
                <strong>Estrutura didática da análise de screening:</strong>
                <ol className="screening-steps-list">
                  <li><strong>Etapa 1 — Visão geral dos campos analisados:</strong> consulte as pontuações consolidadas para os 8 reservatórios confirmados da bacia antes de alterar parâmetros.</li>
                  <li><strong>Etapa 2 — Personalização de pesos e análise individual:</strong> selecione um campo, configure os pesos dos 8 critérios e visualize o ranking com filtros Go/No-Go e radar.</li>
                  <li><strong>Etapa 3 — Relatório preliminar:</strong> emita o documento técnico com as justificativas e referências bibliográficas do método.</li>
                </ol>
              </div>
            </div>

            <div className="screening-overview-intro">
              <h3 id="screening-overview-heading" className="screening-overview-heading">1. Visão geral dos campos analisados (8 reservatórios da bacia)</h3>
              <p className="screening-overview-copy">
                Consulte as pontuações consolidadas para cada reservatório e compare as alternativas de uso do subsolo.
                Selecione um campo para atualizar o painel comparativo.
              </p>
            </div>
            <ScreeningOverviewDashboard />

            <div className="screening-config-intro">
              <h3 className="screening-overview-heading">2. Personalização da análise multicritério (Pesos &amp; Go/No-Go)</h3>
              <p className="screening-overview-copy">
                Ajuste os pesos dos critérios geológicos, técnicos e de superfície, selecione um campo cadastrado na plataforma e observe
                como o ranking e o radar comparativo respondem às mudanças em tempo real.
              </p>
            </div>
            {data ? (
              <ScreeningSimulator
                technologies={data.screeningTechnologies}
                fields={data.fields}
                parameters={data.screeningParameters ?? []}
                references={data.screeningReferences ?? []}
              />
            ) : (
              <p className="empty-state">Conteúdo indisponível no momento.</p>
            )}

            <div className="screening-agent-cta">
              <div>
                <span className="section-tag tag-cyan">Análise individual</span>
                <h3>Quer analisar propriedades ou estimar dados faltantes?</h3>
                <p>Avance para o Agente Geológico, ajuste as propriedades petrofísicas e gere relatórios técnicos com apoio de inteligência artificial.</p>
              </div>
              <a className="btn btn-primary" href="#agente-geologico">Analisar com Agente Geológico <span aria-hidden="true">→</span></a>
            </div>
          </section>

          <section id="agente-geologico" className="platform-section">
            <div className="section-header">
              <span className="section-tag tag-cyan">Machine learning · Tema Geologia</span>
              <h2 className="section-title">Agente Geológico</h2>
              <p className="section-subtitle">
                Apoio inteligente para exploração e análise de dados geológicos, predição de propriedades
                em reservatórios com dados incompletos e identificação de análogos na Bacia do Recôncavo.
              </p>
            </div>

            {/* Diferenciação entre Demonstração Aberta e Ferramentas Avançadas */}
            <div className="agent-levels-panel">
              <div className="agent-level-card">
                <div className="agent-level-head">
                  <h3 className="agent-level-title">Consulta Introdutória &amp; Demonstração</h3>
                  <span className="badge badge-opc">Acesso Aberto</span>
                </div>
                <p className="agent-level-desc">
                  Ambiente público de exploração baseado no acervo confirmado da Bacia do Recôncavo.
                </p>
                <ul className="agent-level-features">
                  <li>Seleção entre 120 intervalos reais da planilha com dados oficiais da ANP</li>
                  <li>Predição de porosidade, permeabilidade e espessura com modelos ML (scikit-learn)</li>
                  <li>Gráficos de dispersão, sensibilidade e histogramas de probabilidade</li>
                  <li>Emissão e download de Relatório Técnico Preliminar em PDF</li>
                </ul>
                <div className="agent-level-footer">
                  <span className="sim-access-tag sim-access-open">Disponível abaixo</span>
                </div>
              </div>

              <div className="agent-level-card is-pro">
                <div className="agent-level-head">
                  <h3 className="agent-level-title">Ferramentas Avançadas de Análise</h3>
                  <span className="badge badge-transition">Perfil Técnico</span>
                </div>
                <p className="agent-level-desc">
                  Funcionalidades avançadas para pesquisadores, docentes e operadoras da indústria.
                </p>
                <ul className="agent-level-features">
                  <li>Inserção e simulação de dados confidenciais de poços próprios</li>
                  <li>Armazenamento de histórico individual e pareceres de reservatório na nuvem</li>
                  <li>Calibração fina com novos análogos geológicos e exportação estruturada</li>
                  <li>Interação com Assistente RAG de inteligência artificial com teto dedicado</li>
                </ul>
                <div className="agent-level-footer">
                  <span className="sim-access-tag sim-access-auth">Exige Autenticação</span>
                  <AuthButton className="btn btn-outline btn-sm">Cadastrar Perfil</AuthButton>
                </div>
              </div>
            </div>

            {/* O agente mantém o fluxo de seleção, edição de parâmetros e geração do relatório. */}
            <GeoAgentDashboard fields={data?.fields ?? []} />
          </section>
        </div>
      </main>

      <PlatformFooter />
      {!content.ok && <ApiErrorNotice />}
    </PlatformProvider>
  );
}
