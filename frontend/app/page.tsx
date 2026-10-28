/**
 * Landing page do Campo Escola Digital ("/").
 *
 * Só compõe as seções: o conteúdo da API (equipe, publicações, parceiros, números) é buscado
 * no servidor e já chega no HTML. Se o Django estiver fora do ar, a página abre mesmo assim,
 * com um aviso e as seções de dados indisponíveis.
 */

import Link from "next/link";

import { PublicationsList, TeamGrid } from "@/components/landing/ContentSections";
import { HeroCarousel } from "@/components/landing/HeroCarousel";
import { PartnersMarquee } from "@/components/landing/PartnersMarquee";
import { RevealOnScroll } from "@/components/landing/RevealOnScroll";
import {
  AboutSection,
  FinalCta,
  PlatformFeatures,
  ResearchSection,
} from "@/components/landing/StaticSections";
import { StatsCounter } from "@/components/landing/StatsCounter";
import { computeStats } from "@/domain/content/stats";
import { ApiErrorNotice } from "@/components/layout/ApiErrorNotice";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { MOBILE_QUERY, type NavLink, SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { loadSiteContent } from "@/lib/api/server";

const NAV: NavLink[] = [
  { href: "#parceiros", label: "Parceiros" },
  { href: "#sobre", label: "Sobre" },
  { href: "#pesquisa", label: "Tecnologias do Subsolo" },
  { href: "#plataforma", label: "Plataforma" },
  { href: "#equipe", label: "Equipe" },
  { href: "#publicacoes", label: "Publicações" },
];

export default async function LandingPage() {
  const content = await loadSiteContent();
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
        <AboutSection />
        <ResearchSection />
        <PlatformFeatures />

        <section id="equipe" className="landing-section landing-section-alt">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-amber">Equipe</span>
              <h2 className="landing-title">Quem faz o Campo Escola Digital</h2>
              <p className="landing-lead">
                Docentes, pesquisadores e bolsistas responsáveis pelas investigações e pelos ativos da rede.
              </p>
            </header>
            <TeamGrid team={data?.researchTeam ?? null} />
          </div>
        </section>

        <section id="publicacoes" className="landing-section">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-cyan">Produção acadêmica</span>
              <h2 className="landing-title">Publicações recentes</h2>
              <p className="landing-lead">
                Artigos, dissertações e TCCs produzidos a partir dos campos da bacia.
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

        <section id="parceiros" className="landing-section landing-section-alt partners-section">
          <div className="container">
            <header className="landing-section-header reveal">
              <span className="section-tag tag-emerald">Cooperação &amp; fomento</span>
              <h2 className="landing-title">Parceiros que tornam isso possível</h2>
            </header>
          </div>
          {data && <PartnersMarquee sponsors={data.sponsors} />}
        </section>

        <FinalCta />
      </main>

      <SiteFooter />
      {!content.ok && <ApiErrorNotice />}
    </div>
  );
}
