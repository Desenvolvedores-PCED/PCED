/**
 * Fórum das empresas ("/desafios"): desafios e publicações de empresas e instituições, com
 * mediação. A leitura é aberta; participar exige conta e publicar, conta institucional.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { ChallengeBoard } from "@/components/challenges/ChallengeBoard";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Desafios — Campo Escola Digital",
  description:
    "Desafios e publicações de empresas e instituições parceiras do Campo Escola Digital: proposta, etapas, prazos e envio de resoluções.",
};

export default function ChallengesPage() {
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
            <span className="brand-context">Desafios</span>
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
            <span className="section-tag tag-cyan">Fórum das empresas</span>
            <h1 className="section-title">Desafios e publicações</h1>
            <p className="section-subtitle">
              Empresas e instituições parceiras publicam desafios reais, com etapas e prazos. Confirme sua
              participação, acompanhe o cronograma e envie a sua resolução pelo meio indicado.
            </p>
          </div>
          <ChallengeBoard />
        </div>
      </main>
      <PlatformFooter />
    </PlatformProvider>
  );
}
