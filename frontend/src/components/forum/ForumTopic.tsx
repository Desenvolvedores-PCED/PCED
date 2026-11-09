"use client";

/**
 * Um tópico do fórum: texto, respostas publicadas (e as da própria pessoa aguardando
 * moderação) e o formulário de resposta (só com conta).
 */

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { useSessionUser } from "@/hooks/useSessionUser";
import { ApiError, firstErrorMessage } from "@/lib/api/ApiClient";
import { ROUTES } from "@/lib/routes";
import { STATUS_LABEL, type TopicDetail, formatForumDate, forumService } from "@/services/ForumService";

function message(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 404) return "Tópico não encontrado ou ainda aguardando moderação.";
    if (err.status >= 500) return "O servidor não respondeu agora. Tente novamente em instantes.";
    return firstErrorMessage(err.body) ?? err.message;
  }
  return "Não foi possível concluir agora. Tente novamente.";
}

export function ForumTopic({ id }: { id: number }) {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  const [topic, setTopic] = useState<TopicDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    forumService
      .get(id)
      .then((result) => {
        if (!alive) return;
        setTopic(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (alive) setError(message(err));
      });
    return () => {
      alive = false;
    };
  }, [id, user, reloadKey]);

  async function reply(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setSending(true);
    setFormError(null);
    try {
      await forumService.reply(id, String(new FormData(form).get("corpo") ?? ""));
      form.reset();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setFormError(message(err));
    } finally {
      setSending(false);
    }
  }

  const back = (
    <Link href={ROUTES.forum} className="forum-back">
      ← Voltar aos fóruns
    </Link>
  );

  if (error) {
    return (
      <>
        {back}
        <p className="empty-state">{error}</p>
      </>
    );
  }
  if (!topic) return <p className="empty-state">Carregando...</p>;

  return (
    <article className="forum-thread">
      {back}
      <header className="card-glass forum-thread-head">
        <div className="forum-topic-meta">
          <span className="forum-tag">{topic.categoriaLabel}</span>
          {topic.status !== "publicado" && (
            <span className={`forum-status forum-status-${topic.status}`}>{STATUS_LABEL[topic.status]}</span>
          )}
        </div>
        <h1 className="forum-thread-title">{topic.titulo}</h1>
        <p className="forum-topic-footer">
          {topic.autor} · {formatForumDate(topic.criadoEm)}
        </p>
        <p className="forum-text">{topic.corpo}</p>
        {topic.status === "recusado" && topic.motivo && (
          <p className="forum-topic-reason">Motivo: {topic.motivo}</p>
        )}
      </header>

      <h2 className="student-group-title">
        {topic.listaRespostas.length} {topic.listaRespostas.length === 1 ? "resposta" : "respostas"}
      </h2>
      <ol className="forum-replies">
        {topic.listaRespostas.map((item) => (
          <li key={item.id} className={`card-glass forum-reply${item.destaque ? " highlighted" : ""}`}>
            <p className="forum-topic-footer">
              <strong>{item.autor}</strong> · {formatForumDate(item.criadoEm)}
              {item.destaque && <span className="forum-tag forum-tag-pinned">Destaque da mediação</span>}
              {item.status !== "publicado" && (
                <span className={`forum-status forum-status-${item.status}`}>
                  {STATUS_LABEL[item.status]}
                </span>
              )}
            </p>
            <p className="forum-text">{item.corpo}</p>
          </li>
        ))}
      </ol>

      {topic.status === "publicado" &&
        (user ? (
          <form className="card-glass forum-form" onSubmit={reply}>
            <label className="form-label" htmlFor="replyBody">
              Sua resposta:
            </label>
            <textarea
              id="replyBody"
              name="corpo"
              className="form-control"
              rows={4}
              minLength={5}
              maxLength={3000}
              required
            />
            <p className="forum-hint">Sua resposta aparece para todos depois de aprovada pela mediação.</p>
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              {sending ? "Enviando..." : "Responder"}
            </button>
          </form>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth("entrar")}>
            Entrar para responder
          </button>
        ))}
    </article>
  );
}
