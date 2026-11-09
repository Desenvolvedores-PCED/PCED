/** Um tópico do fórum ("/forum/123"). */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ForumTopic } from "@/components/forum/ForumTopic";
import { BrandName, LogoMark } from "@/components/layout/BrandLogo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { PlatformFooter } from "@/components/platform/PlatformFooter";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Tópico do fórum — Campo Escola Digital",
};

export default async function ForumTopicPage({ params }: PageProps<"/forum/[id]">) {
  const { id } = await params;
  const topicId = Number(id);
  if (!Number.isInteger(topicId) || topicId <= 0) notFound();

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
            <Link href={ROUTES.forum} className="btn-legal-pill">
              Fóruns
            </Link>
            <HeaderAuthButton />
          </>
        }
      />
      <main id="conteudo" className="platform-main">
        <div className="container student-area">
          <ForumTopic id={topicId} />
        </div>
      </main>
      <PlatformFooter />
    </PlatformProvider>
  );
}
