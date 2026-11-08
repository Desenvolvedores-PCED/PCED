/**
 * Simulador RV ("/simulador"): gêmeos digitais do bombeio mecânico de Quiambina e da estação
 * de gás de Fazenda Mamoeiro.
 *
 * O parâmetro ?campo= (ex.: /simulador?campo=mamoeiro) escolhe o ativo exibido ao abrir;
 * valores desconhecidos caem no bombeio de Quiambina. Não depende da API de conteúdo.
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import type { Metadata } from "next";
import Link from "next/link";

import { HeaderAuthButton } from "@/components/platform/PlatformButtons";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { DigitalTwinSimulator } from "@/components/simulator/DigitalTwinSimulator";
import { SimulationCatalog } from "@/components/simulator/SimulationCatalog";
import { toAssetId } from "@/domain/simulator/assets";
import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Simulador RV 3D — Quiambina & Fazenda Mamoeiro",
  description:
    "Ambientes Virtuais Imersivos do PCED: Bombeio Mecânico em Quiambina com Carta Dinamométrica e " +
    "Estação de Gás de Fazenda Mamoeiro.",
};

export default async function SimulatorPage({ searchParams }: PageProps<"/simulador">) {
  const { campo } = await searchParams;
  const initialAsset = toAssetId(Array.isArray(campo) ? campo[0] : campo);

  return (
    <PlatformProvider origin="rv">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      {/* Sem mobileQuery: o cabeçalho recolhe sempre que as ações não couberem */}
      <SiteHeader
        brand={
          <div className="header-brand-group">
            <Link
              href={ROUTES.platform}
              className="btn-legal-pill header-back"
              title="Voltar para a página da Plataforma PCED"
            >
              <span aria-hidden="true">⬅</span> Voltar ao PCED
            </Link>
            <div className="brand-wrapper">
              <img
                className="brand-logo-mark logo-on-dark"
                src="/assets/images/logo/logo-mark-light.png"
                alt=""
                width={266}
                height={215}
              />
              <img
                className="brand-logo-mark logo-on-light"
                src="/assets/images/logo/logo-mark.png"
                alt=""
                width={266}
                height={215}
              />
              <div className="brand-text">
                <h1>
                  Ambiente Virtual Imersivo (RV)
                  <span className="brand-badge">WebGL 3D</span>
                </h1>
                <p>Digital Twins de Bombeio Mecânico e Estação de Gás</p>
              </div>
            </div>
          </div>
        }
        actions={
          <>
            <Link href={ROUTES.home} className="btn-legal-pill">
              <span aria-hidden="true">🏛️</span> Grupo de Pesquisa
            </Link>
            <HeaderAuthButton label="Sessão RV" />
          </>
        }
      />

      <main id="conteudo" className="simulator-main">
        <div className="container">
          <div className="simulator-head">
            <div>
              <span className="section-tag tag-cyan">Simulação Cinemática &amp; Diagnóstico Operacional</span>
              <h2 className="simulator-title">Gêmeos Digitais dos Campos Base do Recôncavo</h2>
            </div>
            <div className="simulator-head-actions">
              <Link
                href={`${ROUTES.platform}#mapa-bacia`}
                className="btn btn-secondary btn-sm btn-link-plain"
              >
                <span aria-hidden="true">🗺️</span> Ver Campo no Mapa
              </Link>
            </div>
          </div>

          {/* key: ao navegar para outro ?campo=, o simulador recomeça no ativo pedido */}
          <DigitalTwinSimulator key={initialAsset} initialAsset={initialAsset} />

          {/* Catálogo de simulações e ficha técnica do ativo (ETAPA 4) */}
          <SimulationCatalog currentAsset={initialAsset} />
        </div>
      </main>
    </PlatformProvider>
  );
}
