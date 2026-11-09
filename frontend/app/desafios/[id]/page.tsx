/** Uma publicação ou desafio do fórum das empresas ("/desafios/123"). */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ChallengeDetail } from "@/components/challenges/ChallengeDetail";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Desafio — Campo Escola Digital",
};

export default async function ChallengePage({ params }: PageProps<"/desafios/[id]">) {
  const { id } = await params;
  const challengeId = Number(id);
  if (!Number.isInteger(challengeId) || challengeId <= 0) notFound();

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
            <Link href={ROUTES.challenges} className="btn-legal-pill">
              Desafios
            </Link>
            <HeaderAuthButton />
          </>
        }
      />
      <main id="conteudo" className="platform-main">
        <div className="container student-area">
          <ChallengeDetail id={challengeId} />
        </div>
      </main>
      <PlatformFooter />
    </PlatformProvider>
  );
}
