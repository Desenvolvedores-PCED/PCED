/**
 * Seções da plataforma renderizadas no servidor: portais RV, eixos temáticos e linha do
 * tempo regulatória. O conteúdo da API já chega no HTML, escapado pelo React; só os botões
 * que abrem modais são componentes de cliente (PlatformButtons).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";

import { ROUTES, simulatorUrl } from "@/lib/routes";
import type { RegulatoryMilestone, ThematicModule } from "@/types/api";

import { AuthButton, RoadmapButton } from "./PlatformButtons";

function EmptyState({ message }: { message: string }) {
  return <p className="empty-state">{message}</p>;
}

const UNAVAILABLE = "Conteúdo indisponível no momento.";

interface RvCardProps {
  variant: "oil" | "gas";
  image: string;
  imageAlt: string;
  badge: string;
  title: string;
  text: string;
  fieldId: string;
}

function RvCard({ variant, image, imageAlt, badge, title, text, fieldId }: RvCardProps) {
  return (
    <div className={`card-glass rv-card rv-card-${variant}`}>
      <div className="rv-card-media">
        <img src={image} alt={imageAlt} width={640} height={320} loading="lazy" />
        <span className={`badge badge-${variant}`}>{badge}</span>
      </div>
      <h4 className="rv-card-title">{title}</h4>
      <p className="rv-card-text">{text}</p>
      <div className="rv-card-footer">
        <span className={`rv-card-trl${variant === "gas" ? " rv-card-trl-gas" : ""}`}>
          TRL 5 • WebGL Interativo
        </span>
        <Link href={simulatorUrl(fieldId)} className="btn btn-primary btn-sm btn-link-plain">
          Abrir Simulador 3D →
        </Link>
      </div>
    </div>
  );
}

/** Portais de acesso aos campos simulados em RV. */
export function RvPortals() {
  return (
    <section id="portais-rv" className="platform-section">
      <div className="card-glass promo-card rv-portals">
        <div className="rv-portals-head">
          <div>
            <span className="section-tag tag-cyan">Ambientes Virtuais Imersivos (AVIs)</span>
            <h3 className="promo-title rv-portals-title">Portais para os Campos Simulados em RV / 3D</h3>
            <p className="rv-portals-lead">
              Ambientes virtuais fidedignos desenvolvidos para formação prática, análise de falhas
              operacionais e extensões por método de elevação. O acesso completo aos modelos imersivos e salas
              multiusuário requer cadastro de perfil técnico, que você pode realizar a partir deste portal.
            </p>
          </div>
          <AuthButton className="btn btn-cyan btn-lg">Cadastrar-se para Acesso RV</AuthButton>
        </div>

        <div className="rv-grid">
          <RvCard
            variant="oil"
            image="/assets/images/quiambina_field.jpg"
            imageAlt="Campo de Quiambina Bombeio Mecânico"
            badge="RV ÓLEO • BM"
            title="Campo de Quiambina — Bombeio Mecânico"
            text="Unidade convencional C-456D em 3D, controle de SPM, traçado da Carta Dinamométrica de superfície e fundo, e logística de escoamento por carretas."
            fieldId="quiambina"
          />
          <RvCard
            variant="gas"
            image="/assets/images/fazenda_mamoeiro.jpg"
            imageAlt="Fazenda Mamoeiro Gás Natural"
            badge="RV GÁS • COMPRESSÃO"
            title="Fazenda Mamoeiro — Estação de Gás"
            text="Manifold de alta pressão, separadores verticais bifásicos, compressores de gás natural e integração com gasoduto de escoamento da Bahiagás."
            fieldId="mamoeiro"
          />

          {/* Futuras expansões em RV */}
          <div className="card-glass rv-card rv-card-roadmap">
            <div>
              <span className="badge badge-method">BIBLIOTECA MODULAR</span>
              <h4 className="rv-card-title">Expansões de Métodos de Elevação</h4>
              <p className="rv-card-text">
                Modelos em desenvolvimento para derivação a partir do Ambiente Base: Bomba de Cavidades
                Progressivas (BCP), Gas Lift, Bombeio Centrífugo Submerso (BCS) e Plunger Lift.
              </p>
            </div>
            <RoadmapButton />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Acordeão dos eixos temáticos de formação. */
export function ThematicModules({ modules }: { modules: ThematicModule[] | null }) {
  return (
    <section id="modulos" className="platform-section">
      <div className="section-header">
        <span className="section-tag tag-amber">Currículo Técnico &amp; Transversal</span>
        <h2 className="section-title">Módulos Temáticos de Formação ({modules?.length ?? 11} Eixos)</h2>
        <p className="section-subtitle">
          Trilhas de conhecimento aplicadas aos Campos Base da Bacia do Recôncavo. Cobrem desde os parâmetros
          físicos de produção até inventário de GEE, gestão regulatória e descomissionamento.
        </p>
      </div>

      {!modules ? (
        <EmptyState message={UNAVAILABLE} />
      ) : (
        modules.map((mod, index) => (
          <div key={mod.id} className="card-glass module-card">
            <details className="module-details">
              <summary className="module-summary">
                <div className="module-heading">
                  <div className="module-index">{index + 1}</div>
                  <div>
                    <h4 className="module-title">{mod.titulo}</h4>
                    <p className="module-summary-text">{mod.resumo}</p>
                  </div>
                </div>
                <span className="module-expand">Expandir ▾</span>
              </summary>
              <div className="module-body">
                <h5 className="module-topics-title">Tópicos e Aplicação Prática no Campo Escola:</h5>
                <ul className="module-topics">
                  {mod.topicos.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </div>
            </details>
          </div>
        ))
      )}
    </section>
  );
}

/** Linha do tempo dos ritos regulatórios. */
export function RegulatoryTimeline({ milestones }: { milestones: RegulatoryMilestone[] | null }) {
  return (
    <section id="regulacao" className="platform-section">
      <div className="section-header">
        <span className="section-tag tag-amber">Governança &amp; Conformidade</span>
        <h2 className="section-title">Regulação ANP — Linha do Tempo do Ativo &amp; Ritos</h2>
        <p className="section-subtitle">
          Linha do tempo interativa detalhando o rito regulatório completo: Oferta Permanente (OPC), aprovação
          do Plano de Desenvolvimento (PD - Resolução ANP nº 17/2015), licenciamento ambiental INEMA e
          abandono (P&amp;A).
        </p>
      </div>

      {!milestones ? (
        <EmptyState message={UNAVAILABLE} />
      ) : (
        milestones.map((milestone, idx) => (
          <div key={`${milestone.fase}-${milestone.titulo}`} className="card-glass milestone-card">
            <div className="milestone-head">
              <div className="milestone-heading">
                <div className="milestone-index">{idx + 1}</div>
                <div>
                  <span className="badge badge-opc milestone-phase">{milestone.fase}</span>
                  <h4 className="milestone-title">{milestone.titulo}</h4>
                </div>
              </div>
              <div className="milestone-meta">
                <span className="milestone-deadline">Prazo Médio: {milestone.prazoMedio}</span>
                <div className="milestone-agency">{milestone.orgao}</div>
              </div>
            </div>
            <p className="milestone-desc">{milestone.descricao}</p>
            <div className="milestone-deliverables">
              {milestone.entregaveis.map((item) => (
                <span key={item} className="badge badge-method">
                  {item}
                </span>
              ))}
            </div>
          </div>
        ))
      )}

      <div className="regulatory-timeline-cta">
        <Link href={ROUTES.regulatory} className="btn btn-primary btn-link-plain">
          Abrir Área Completa de Regulação de E&amp;P (8 Módulos &amp; Fluxogramas) →
        </Link>
      </div>
    </section>
  );
}
