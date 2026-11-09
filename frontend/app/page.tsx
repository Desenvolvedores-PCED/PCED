/**
 * Landing page do Campo Escola Digital ("/").
 *
 * Estruturada conforme as diretrizes do projeto:
 * 1. Apresentação Institucional (Quem somos, Equipe, Apoiadores/Parceiros)
 * 2. Bacia do Recôncavo (História, campos terrestres maduros e território)
 * 3. Tecnologias e Ferramentas (Screening, RV, Agentes inteligentes, Regulação)
 * 4. Metodologia (gamificação: pontuação, conquistas e desafios)
 * 5. Painel dos desafios lançados por empresas e instituições
 * 6. Produção acadêmica recente
 * 7. Chamada de ação para a plataforma
 *
 * O conteúdo da API é buscado no servidor e já chega no HTML.
 */

import Link from "next/link";

import { ChallengesPanel } from "@/components/landing/ChallengesPanel";
import { PublicationsList, TeamGrid } from "@/components/landing/ContentSections";
import { HeroCarousel } from "@/components/landing/HeroCarousel";
import { PartnersMarquee } from "@/components/landing/PartnersMarquee";
import { RevealOnScroll } from "@/components/landing/RevealOnScroll";
import {
  AboutSection,
  FinalCta,
  MethodologySection,
  ReconcavoSection,
  TechnologiesSection,
} from "@/components/landing/StaticSections";
import { StatsCounter } from "@/components/landing/StatsCounter";
import { computeStats } from "@/domain/content/stats";
import { ApiErrorNotice } from "@/components/layout/ApiErrorNotice";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { MOBILE_QUERY, type NavLink, SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { loadChallengePanel, loadSiteContent } from "@/lib/api/server";

const NAV: NavLink[] = [
  { href: "#parceiros", label: "Apoiadores" },
  { href: "#sobre", label: "Quem somos" },
  { href: "#equipe", label: "Equipe" },
  { href: "#reconcavo", label: "Bacia do Recôncavo" },
  { href: "#tecnologias", label: "Tecnologias" },
  { href: "#publicacoes", label: "Publicações" },
];

export default async function LandingPage() {
  const [content, challenges] = await Promise.all([loadSiteContent(), loadChallengePanel()]);
  const data = content.ok ? content.data : null;

  return (
    <div className="landing">
      <span id="top" className="page-top-anchor" />
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <RevealOnScroll />

      <SiteHeader
        variant="landing-header"
        solidOnScroll
        mobileQuery={MOBILE_QUERY}
        nav={NAV}
        brand={
          <a href="#inicio" className="brand-wrapper" aria-label="Campo Escola Digital — início">
            <LogoMark />
            <BrandName />
          </a>
        }
        actions={
          <Link href="/plataforma" className="btn btn-primary landing-header-cta">
            Acessar Plataforma <span aria-hidden="true">→</span>
          </Link>
        }
      />

      <main id="conteudo">
        <HeroCarousel interval={6000} />
        <StatsCounter stats={data ? computeStats(data) : null} />

        {/* Instituições e apoiadores */}
        <section id="parceiros" className="landing-section landing-section-alt partners-section">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-emerald">Cooperação &amp; fomento</span>
              <h2 className="landing-title">Instituições e apoiadores</h2>
              <p className="landing-lead">
                Cooperação estratégica reunindo academia, centros de tecnologia aplicada, operadoras onshore e
                agências de fomento.
              </p>
            </header>
          </div>
          {data && <PartnersMarquee sponsors={data.sponsors} />}
        </section>

        {/* 1. Apresentação Institucional — Quem somos */}
        <AboutSection />

        <section id="equipe" className="landing-section landing-section-alt">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-amber">Equipe</span>
              <h2 className="landing-title">Quem faz o Campo Escola Digital</h2>
              <p className="landing-lead">
                Docentes, orientadores, pesquisadores e bolsistas responsáveis pelas investigações científicas
                e pelo desenvolvimento da plataforma.
              </p>
            </header>
            <TeamGrid team={data?.researchTeam ?? null} />
          </div>
        </section>

        {/* 2. Bacia do Recôncavo */}
        <ReconcavoSection />

        {/* 3. Tecnologias e ferramentas (Screening, RV, Agentes, Regulação) */}
        <TechnologiesSection />

        {/* 4. Metodologia (gamificação) */}
        <MethodologySection />

        {/* 5. Painel dos desafios */}
        <ChallengesPanel panel={challenges} />

        {/* 6. Produção acadêmica */}
        <section id="publicacoes" className="landing-section">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-cyan">Produção acadêmica</span>
              <h2 className="landing-title">Publicações recentes</h2>
              <p className="landing-lead">
                Artigos, dissertações e TCCs produzidos a partir dos campos da Bacia do Recôncavo.
              </p>
            </header>
            <PublicationsList fields={data?.fields ?? null} />
            <div className="section-cta reveal">
              <Link href="/plataforma#mapa-bacia" className="btn btn-outline">
                Ver o acervo completo por campo <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 7. Chamada de ação final */}
        <FinalCta />
      </main>

      <SiteFooter />
      {!content.ok && <ApiErrorNotice />}
    </div>
  );
}
