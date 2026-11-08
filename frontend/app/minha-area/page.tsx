/**
 * Área do aluno ("/minha-area"): painel pessoal com perfil, progresso nos módulos,
 * atalhos para as ferramentas e histórico de acessos (Etapa 7 do documento orientador).
 *
 * Os módulos temáticos vêm da API no servidor; o painel é um componente de cliente que lê a
 * sessão do cadastro e o progresso salvo no navegador.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { ApiErrorNotice } from "@/components/layout/ApiErrorNotice";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { StudentDashboard } from "@/components/student/StudentDashboard";
import { loadSiteContent } from "@/lib/api/server";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Minha Área — Campo Escola Digital",
  description: "Painel pessoal do Campo Escola Digital: progresso nos módulos, ferramentas e histórico.",
  robots: { index: false },
};

export default async function StudentAreaPage() {
  const content = await loadSiteContent();
  const data = content.ok ? content.data : null;

  return (
    <PlatformProvider origin="pced" legal={data?.legalInstrument ?? null}>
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
            <span className="brand-context">Minha Área</span>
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
            <span className="section-tag tag-cyan">Área do aluno</span>
            <h1 className="section-title">Minha Área</h1>
          </div>
          <StudentDashboard modules={data?.thematicModules ?? null} />
        </div>
      </main>

      <PlatformFooter />
      {!content.ok && <ApiErrorNotice />}
    </PlatformProvider>
  );
}
