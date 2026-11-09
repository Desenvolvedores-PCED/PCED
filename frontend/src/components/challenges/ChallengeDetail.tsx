"use client";

/**
 * Uma publicação do fórum das empresas ("/desafios/123"). Num desafio mostra a proposta, a
 * forma de envio, as etapas com prazos e a área de participação: confirmar participação e,
 * quando o envio é pela plataforma, mandar o link da resolução. A proponente vê quem participa.
 */

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { useSessionUser } from "@/hooks/useSessionUser";
import { ROUTES } from "@/lib/routes";
import {
  type ChallengeDetail as Detail,
  challengeService,
  formatDeadline,
} from "@/services/ChallengeService";
import { formatForumDate } from "@/services/ForumService";

import { ChallengeBadges } from "./ChallengeBoard";
import { errorMessage } from "./messages";

const NOT_FOUND = "Publicação não encontrada ou ainda aguardando moderação.";

export function ChallengeDetail({ id }: { id: number }) {
  const user = useSessionUser();
  const [item, setItem] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    challengeService
      .get(id)
      .then((result) => {
        if (!alive) return;
        setItem(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (alive) setError(errorMessage(err, NOT_FOUND));
      });
    return () => {
      alive = false;
    };
  }, [id, user, reloadKey]);

  const back = (
    <Link href={ROUTES.challenges} className="forum-back">
      ← Voltar ao fórum das empresas
    </Link>
  );

  if (error)
    return (
      <>
        {back}
        <p className="empty-state">{error}</p>
      </>
    );
  if (!item) return <p className="empty-state">Carregando...</p>;

  const isChallenge = item.tipo === "desafio";
  return (
    <article className="forum-thread">
      {back}
      <header className="card-glass forum-thread-head">
        <ChallengeBadges item={item} showStatus />
        <h1 className="forum-thread-title">{item.titulo}</h1>
        <p className="forum-topic-footer">
          {item.organizacao}
          {item.publicadoEm && ` · publicado em ${formatForumDate(item.publicadoEm)}`}
        </p>
        <p className="forum-text">{item.descricao}</p>
        {item.status === "recusado" && item.motivo && (
          <p className="forum-topic-reason">Motivo: {item.motivo}</p>
        )}
      </header>

      {isChallenge && (
        <>
          <section className="card-glass challenge-info" aria-label="Entrega">
            <dl>
              <div>
                <dt>{item.encerrado ? "Encerrou em" : "Data de entrega"}</dt>
                <dd>{formatDeadline(item.prazoEntrega)}</dd>
              </div>
              <div>
                <dt>Forma de envio</dt>
                <dd>{item.formaEnvioLabel}</dd>
              </div>
              <div>
                <dt>Participantes</dt>
                <dd>{item.participantes}</dd>
              </div>
            </dl>
            {item.instrucoesEnvio && <p className="forum-text">{item.instrucoesEnvio}</p>}
          </section>

          {item.etapas.length > 0 && (
            <section aria-label="Etapas e prazos">
              <h2 className="student-group-title">Etapas e prazos</h2>
              <ol className="challenge-stages">
                {item.etapas.map((stage) => (
                  <li key={stage.id} className={stage.encerrada ? "done" : undefined}>
                    <span className="challenge-stage-date">{formatDeadline(stage.prazo)}</span>
                    <strong>{stage.titulo}</strong>
                    {stage.encerrada && <span className="forum-tag">Prazo encerrado</span>}
                    {stage.descricao && <p>{stage.descricao}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {item.status === "publicado" && (
            <Participation item={item} onChange={() => setReloadKey((k) => k + 1)} />
          )}

          {item.ehAutor && (
            <section aria-label="Participantes">
              <h2 className="student-group-title">Quem confirmou participação</h2>
              {item.listaParticipantes.length === 0 ? (
                <p className="empty-state">Ninguém confirmou participação ainda.</p>
              ) : (
                <ul className="forum-list">
                  {item.listaParticipantes.map((p) => (
                    <li key={`${p.nome}-${p.confirmadoEm}`} className="card-glass forum-reply">
                      <p className="forum-topic-footer">
                        <strong>{p.nome}</strong>
                        {p.instituicao && ` · ${p.instituicao}`} · confirmou em{" "}
                        {formatForumDate(p.confirmadoEm)}
                      </p>
                      {p.resolucao ? (
                        <p className="forum-text">
                          Resolução:{" "}
                          <a href={p.resolucao.link} target="_blank" rel="noopener noreferrer nofollow">
                            {p.resolucao.link}
                          </a>
                          {p.resolucao.comentario && `\n${p.resolucao.comentario}`}
                        </p>
                      ) : (
                        <p className="forum-hint">Resolução ainda não enviada pela plataforma.</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}
    </article>
  );
}

function ExternalDestination({ item }: { item: Detail }) {
  if (item.formaEnvio === "email")
    return (
      <p className="forum-text">
        Envie sua resolução para <a href={`mailto:${item.contatoEnvio}`}>{item.contatoEnvio}</a> até{" "}
        {formatDeadline(item.prazoEntrega)}.
      </p>
    );
  return (
    <p className="forum-text">
      Envie sua resolução pelo endereço indicado pela proponente:{" "}
      <a href={item.contatoEnvio} target="_blank" rel="noopener noreferrer nofollow">
        {item.contatoEnvio}
      </a>
    </p>
  );
}

function Participation({ item, onChange }: { item: Detail; onChange: () => void }) {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (item.ehAutor) return null;

  async function run(action: () => Promise<unknown>, success: string) {
    setSending(true);
    setError(null);
    try {
      await action();
      setNotice(success);
      onChange();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    void run(
      () =>
        challengeService.submit(
          item.id,
          String(fields.get("link") ?? ""),
          String(fields.get("comentario") ?? ""),
        ),
      "Resolução enviada! Você pode atualizá-la até a data de entrega.",
    );
  }

  let body;
  if (item.encerrado) {
    body = <p className="forum-hint">Este desafio está encerrado e não recebe mais participações.</p>;
  } else if (!user) {
    body = (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth("entrar")}>
        Entrar para participar
      </button>
    );
  } else if (!item.participando) {
    body = (
      <button
        type="button"
        className="btn btn-primary btn-sm"
        disabled={sending}
        onClick={() => void run(() => challengeService.join(item.id), "Participação confirmada!")}
      >
        {sending ? "Confirmando..." : "Confirmar participação"}
      </button>
    );
  } else if (item.formaEnvio === "plataforma") {
    body = (
      <form onSubmit={submit}>
        <p className="challenge-joined">Participação confirmada.</p>
        <div className="form-group">
          <label className="form-label" htmlFor="resLink">
            Link da sua resolução (https: documento, repositório, vídeo...):
          </label>
          <input
            id="resLink"
            name="link"
            type="url"
            className="form-control"
            maxLength={500}
            required
            defaultValue={item.minhaResolucao?.link ?? ""}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="resComment">
            Comentário (opcional):
          </label>
          <textarea
            id="resComment"
            name="comentario"
            className="form-control"
            rows={3}
            maxLength={2000}
            defaultValue={item.minhaResolucao?.comentario ?? ""}
          />
        </div>
        {item.minhaResolucao?.enviadaEm && (
          <p className="forum-hint">
            Última versão enviada em {formatForumDate(item.minhaResolucao.enviadaEm)}.
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
          {sending ? "Enviando..." : item.minhaResolucao ? "Atualizar resolução" : "Enviar resolução"}
        </button>
      </form>
    );
  } else {
    body = (
      <>
        <p className="challenge-joined">Participação confirmada.</p>
        <ExternalDestination item={item} />
      </>
    );
  }

  return (
    <section className="card-glass forum-form challenge-participation" aria-label="Participação">
      <h2 className="student-group-title">Participar do desafio</h2>
      {notice && (
        <p className="forum-notice" role="status">
          {notice}
        </p>
      )}
      {body}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
