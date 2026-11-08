"use client";

/**
 * Catálogo de Simulações e Ambientes Relacionados de RV (ETAPA 4).
 *
 * Apresenta a ficha técnica do ativo atual e o catálogo com sugestões
 * de outros ambientes disponíveis e expansões em desenvolvimento (estilo plataforma de vídeo).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { AuthButton } from "@/components/platform/PlatformButtons";
import {
  type AssetId,
  FIELD_TECHNICAL_INFO,
  SIMULATION_CATALOG,
} from "@/domain/simulator/assets";
import { simulatorUrl } from "@/lib/routes";

interface SimulationCatalogProps {
  currentAsset: AssetId;
}

export function SimulationCatalog({ currentAsset }: SimulationCatalogProps) {
  const currentInfo = FIELD_TECHNICAL_INFO[currentAsset];

  return (
    <div className="sim-catalog-container">
      {/* 1. Informações Técnicas do Campo Ativo */}
      <section className="sim-active-field-info" aria-labelledby="active-field-info-title">
        <div className="sim-catalog-head">
          <div>
            <span className="section-tag tag-cyan">Ficha Técnica do Ativo</span>
            <h3 id="active-field-info-title" className="sim-catalog-title">
              {currentInfo.fieldName} — Informações de Campo
            </h3>
            <p className="sim-catalog-lead">
              Dados operacionais e de subsuperfície consolidados a partir do Banco de Dados de E&amp;P (BDEP)
              e relatórios oficiais da ANP para a Bacia do Recôncavo.
            </p>
          </div>
          <Link href="/plataforma#mapa-bacia" className="btn btn-secondary btn-sm btn-link-plain">
            <span aria-hidden="true">🗺️</span> Localizar no Mapa SIG
          </Link>
        </div>

        <div className="sim-field-info-grid">
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Método Operacional</span>
            <span className="sim-field-info-value">{currentInfo.method}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Fluido Principal</span>
            <span className="sim-field-info-value">{currentInfo.fluidType}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Operador / Concessionária</span>
            <span className="sim-field-info-value">{currentInfo.operator}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Município</span>
            <span className="sim-field-info-value">{currentInfo.municipality}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Formações Geológicas</span>
            <span className="sim-field-info-value">{currentInfo.formations}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Status do Ativo</span>
            <span className="sim-field-info-value">{currentInfo.status}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Poços em Operação</span>
            <span className="sim-field-info-value">{currentInfo.activeWells} poços ativos</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Produção Média</span>
            <span className="sim-field-info-value">{currentInfo.averageProduction}</span>
          </div>
          <div className="sim-field-info-item">
            <span className="sim-field-info-label">Pressão / Profundidade</span>
            <span className="sim-field-info-value">{currentInfo.gasPressureOrDepth}</span>
          </div>
        </div>
      </section>

      {/* 2. Catálogo de Ambientes Virtuais e Sugestões Relacionadas */}
      <section className="sim-catalog-section" aria-labelledby="catalog-section-title">
        <div className="sim-catalog-head">
          <div>
            <span className="section-tag tag-amber">Catálogo de Ambientes Virtuais</span>
            <h3 id="catalog-section-title" className="sim-catalog-title">
              Ambientes Virtuais de Simulação &amp; Expansões
            </h3>
            <p className="sim-catalog-lead">
              Navegue pelos gêmeos digitais disponíveis e conheça os módulos em desenvolvimento da biblioteca
              modular de métodos de elevação e salas imersivas.
            </p>
          </div>
        </div>

        <div className="sim-catalog-grid">
          {SIMULATION_CATALOG.map((item) => {
            const isCurrent = item.isAvailable && item.targetAsset === currentAsset;

            return (
              <article
                key={item.id}
                className={`sim-catalog-card${isCurrent ? " is-current" : ""}`}
              >
                <div className="sim-catalog-media">
                  <img
                    src={item.image}
                    alt={item.title}
                    width={480}
                    height={270}
                    loading="lazy"
                  />
                  <div className="sim-catalog-badge-pos">
                    <span className={`badge ${item.badgeClass}`}>{item.badge}</span>
                  </div>
                  {isCurrent && (
                    <span className="sim-catalog-now-playing" aria-label="Ambiente atualmente aberto">
                      ▶ Em Execução
                    </span>
                  )}
                </div>

                <div className="sim-catalog-body">
                  <h4 className="sim-catalog-item-title">{item.title}</h4>
                  <div className="sim-catalog-meta">
                    <span>{item.method}</span>
                    <span>•</span>
                    <span>{item.trl}</span>
                  </div>
                  <p className="sim-catalog-desc">{item.summary}</p>

                  <div className="sim-catalog-footer">
                    <span
                      className={`sim-access-tag ${item.requiresAuth ? "sim-access-auth" : "sim-access-open"}`}
                    >
                      {item.accessLabel}
                    </span>

                    {item.isAvailable ? (
                      isCurrent ? (
                        <span className="btn btn-secondary btn-sm" aria-disabled="true">
                          Ativo Atual
                        </span>
                      ) : (
                        <Link
                          href={simulatorUrl(item.targetAsset)}
                          className="btn btn-primary btn-sm btn-link-plain"
                        >
                          Abrir Simulação →
                        </Link>
                      )
                    ) : (
                      <AuthButton className="btn btn-outline btn-sm">
                        Solicitar Acesso
                      </AuthButton>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

