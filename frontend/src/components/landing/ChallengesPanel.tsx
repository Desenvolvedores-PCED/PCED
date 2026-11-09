/**
 * Painel dos desafios da página inicial (componente de servidor): os desafios lançados por
 * empresas e instituições, do mais recente para o mais antigo, com a situação de cada um
 * (aberto ou encerrado) e o total já lançado. O detalhe fica no fórum das empresas.
 */

import Link from "next/link";

import { ROUTES, challengeUrl } from "@/lib/routes";
import { staggerClass } from "@/lib/stagger";
import { type ChallengePanel, formatDeadline } from "@/services/ChallengeService";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function ChallengesPanel({ panel }: { panel: ChallengePanel | null }) {
  return (
    <section id="desafios" className="landing-section landing-section-alt">
      <div className="container">
        <header className="landing-section-header reveal">
          <span className="section-tag tag-cyan">Painel dos desafios</span>
          <h2 className="landing-title">Desafios propostos pela indústria</h2>
          <p className="landing-lead">
            Empresas e instituições parceiras lançam problemas reais, com etapas e prazos. Confirme sua
            participação, acompanhe o cronograma e envie a sua resolução.
          </p>
        </header>

        {panel === null ? (
          <p className="empty-state">Painel dos desafios indisponível no momento.</p>
        ) : (
          <>
            <dl className="challenge-stats reveal">
              <div>
                <dt>Desafios lançados</dt>
                <dd>{panel.total}</dd>
              </div>
              <div>
                <dt>Abertos agora</dt>
                <dd>{panel.abertos}</dd>
              </div>
            </dl>

            {panel.recentes.length === 0 ? (
              <p className="empty-state">
                Nenhum desafio lançado ainda. Empresas e instituições parceiras podem propor desafios pelo
                fórum das empresas.
              </p>
            ) : (
              <ul className="challenge-grid">
                {panel.recentes.map((item, i) => (
                  <li key={item.id} className={staggerClass(i)}>
                    <Link href={challengeUrl(item.id)} className="challenge-card">
                      <div className="challenge-card-meta">
                        <span className="challenge-org">{item.organizacao}</span>
                        <span
                          className={`challenge-badge ${item.encerrado ? "challenge-badge-closed" : "challenge-badge-open"}`}
                        >
                          {item.encerrado ? "Encerrado" : "Aberto"}
                        </span>
                      </div>
                      <h3>{item.titulo}</h3>
                      <p>{item.resumo}</p>
                      <p className="challenge-card-footer">
                        {item.prazoEntrega && (
                          <span>
                            {item.encerrado ? "Encerrou em" : "Entrega até"}{" "}
                            {formatDeadline(item.prazoEntrega)}
                          </span>
                        )}
                        <span>{plural(item.participantes, "participante", "participantes")}</span>
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        <div className="section-cta reveal">
          <Link href={ROUTES.challenges} className="btn btn-outline">
            Ver todos os desafios <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
