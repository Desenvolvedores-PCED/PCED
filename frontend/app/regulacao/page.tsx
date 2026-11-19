/**
 * Página da Área de Regulação de E&P do Campo Escola Digital ("/regulacao").
 *
 * Apresenta o ciclo de vida regulatório completo de E&P no Brasil sob governança da ANP:
 * Rodadas de Licitação e Oferta Permanente (OPC), celebração de contrato, exploração,
 * perfuração, reabilitação de campos maduros, declaração de comercialidade, desenvolvimento,
 * produção e descomissionamento.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { type NavLink, SiteHeader } from "@/components/layout/SiteHeader";
import { RegulatoryExplorer } from "@/components/regulatory/RegulatoryExplorer";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Regulação de Exploração e Produção de O&G no Brasil",
  description:
    "Área didática de regulação do Campo Escola Digital: etapas, ritos regulatórios da ANP, " +
    "fluxogramas de exploração, perfuração, reabilitação e documentos obrigatórios.",
};

const NAV: NavLink[] = [
  { href: "#visao-geral", label: "Visão Geral" },
  { href: "#ciclo-vida", label: "Ciclo de Vida" },
  { href: "#fluxograma-modulo", label: "Fluxogramas" },
  { href: "#modulos", label: "Módulos Regulatórios" },
];

export default function RegulatoryPage() {
  return (
    <div className="regulatory-page">
      <span id="top" className="page-top-anchor" />
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      <SiteHeader
        variant="platform-header"
        nav={NAV}
        navLabel="Navegação da área regulatória"
        brand={
          <Link
            href={ROUTES.home}
            className="brand-wrapper"
            title="Ir para a página inicial do Campo Escola Digital"
          >
            <LogoMark />
            <BrandName />
            <span className="brand-context">Regulação</span>
          </Link>
        }
        actions={
          <>
            <Link href={ROUTES.home} className="btn-legal-pill">
              <span aria-hidden="true">🏛️</span> Grupo de Pesquisa
            </Link>
            <Link href={ROUTES.platform} className="btn btn-primary btn-sm btn-link-plain">
              Acessar Plataforma <span aria-hidden="true">→</span>
            </Link>
          </>
        }
      />

      <main id="conteudo" className="regulatory-main">
        <div className="container">
          <header id="visao-geral" className="regulatory-hero">
            <div className="regulatory-hero-header">
              <span className="section-tag tag-amber">Governança &amp; Conformidade Regulatória</span>
              <h1 className="regulatory-hero-title">
                Regulação da Exploração e Produção de Óleo e Gás no Brasil
              </h1>
              <p className="regulatory-hero-lead">
                Ambiente de aprendizagem dedicado à compreensão dos processos, normas e exigências da
                Agência Nacional do Petróleo, Gás Natural e Biocombustíveis (ANP), desde a disponibilização
                de áreas para contratação até a fase de produção e o descomissionamento de instalações.
              </p>
            </div>
          </header>

          <span id="ciclo-vida" className="page-top-anchor" aria-hidden="true" />
          <span id="modulos" className="page-top-anchor" aria-hidden="true" />
          {/* Componente interativo com os 8 módulos e fluxogramas */}
          <RegulatoryExplorer />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

