/**
 * Fóruns ("/forum"): discussões da comunidade do Campo Escola Digital, com mediação
 * (Etapa 8 do documento orientador). A leitura é aberta; participar exige conta.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { ForumBoard } from "@/components/forum/ForumBoard";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Fóruns — Campo Escola Digital",
  description:
    "Discussões, dúvidas e propostas de solução da comunidade do Campo Escola Digital, com mediação.",
};

export default function ForumPage() {
  return (
    <PlatformProvider origin="pced">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <SiteHeader
        variant="platform-header"
        brand={
          <Link
            href={ROUTES.home}
            className="brand-wrapper"
            title="Ir para a página inicial do Campo Escola Digital"
          >
            <LogoMark />
            <BrandName />
            <span className="brand-context">Fóruns</span>
          </Link>
        }
        actions={
          <>
            <Link href={ROUTES.platform} className="btn-legal-pill">
              Plataforma
            </Link>
            <HeaderAuthButton />
          </>
        }
      />
      <main id="conteudo" className="platform-main">
        <div className="container student-area">
          <div className="section-header">
            <span className="section-tag tag-cyan">Colaboração</span>
            <h1 className="section-title">Fóruns</h1>
            <p className="section-subtitle">
              Tire dúvidas, discuta temas da Bacia do Recôncavo e proponha soluções. Toda publicação passa
              pela mediação do grupo de pesquisa antes de ficar visível.
            </p>
          </div>
          <ForumBoard />
        </div>
      </main>
      <PlatformFooter />
    </PlatformProvider>
  );
}
