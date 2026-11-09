"use client";

/**
 * Lista dos fóruns: filtro por categoria, tópicos publicados, os envios da própria pessoa
 * que aguardam moderação e o formulário de novo tópico (só com conta).
 */

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { useSessionUser } from "@/hooks/useSessionUser";
import { ApiError, firstErrorMessage } from "@/lib/api/ApiClient";
import { forumTopicUrl } from "@/lib/routes";
import {
  STATUS_LABEL,
  type TopicList,
  type TopicSummary,
  formatForumDate,
  forumService,
} from "@/services/ForumService";

function message(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status >= 500) return "O servidor não respondeu agora. Tente novamente em instantes.";
    return firstErrorMessage(err.body) ?? err.message;
  }
  return "Não foi possível concluir agora. Tente novamente.";
}

export function ForumBoard() {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  const [categoria, setCategoria] = useState("");
  const [pagina, setPagina] = useState(1);
  const [data, setData] = useState<TopicList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  // Recarrega ao trocar filtro/página, ao enviar e quando a pessoa entra ou sai da conta
  useEffect(() => {
    let alive = true;
    forumService
      .list(categoria, pagina)
      .then((result) => {
        if (!alive) return;
        setData(result);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(message(err));
      });
    return () => {
      alive = false;
    };
  }, [categoria, pagina, user, reloadKey]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    setSending(true);
    setFormError(null);
    try {
      await forumService.create({
        titulo: String(fields.get("titulo") ?? ""),
        corpo: String(fields.get("corpo") ?? ""),
        categoria: String(fields.get("categoria") ?? ""),
      });
      form.reset();
      setWriting(false);
      setNotice("Tópico enviado! Ele aparece para todos depois de aprovado pela mediação.");
      reload();
    } catch (err) {
      setFormError(message(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="forum">
      <div className="forum-toolbar">
        <div className="forum-filters" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            className={`forum-chip${categoria === "" ? " active" : ""}`}
            onClick={() => {
              setCategoria("");
              setPagina(1);
            }}
          >
            Todos
          </button>
          {data?.categorias.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`forum-chip${categoria === cat.id ? " active" : ""}`}
              onClick={() => {
                setCategoria(cat.id);
                setPagina(1);
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>
        {user ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setWriting((v) => !v)}>
            {writing ? "Cancelar" : "Novo tópico"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth("entrar")}>
            Entrar para participar
          </button>
        )}
      </div>

      {notice && (
        <p className="forum-notice" role="status">
          {notice}
        </p>
      )}

      {writing && user && (
        <form className="card-glass forum-form" onSubmit={submit}>
          <div className="form-group">
            <label className="form-label" htmlFor="topicTitle">
              Título:
            </label>
            <input
              id="topicTitle"
              name="titulo"
              className="form-control"
              minLength={8}
              maxLength={160}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="topicCategory">
              Categoria:
            </label>
            <select id="topicCategory" name="categoria" className="form-control" required defaultValue="">
              <option value="" disabled>
                Selecione
              </option>
              {data?.categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="topicBody">
              Texto:
            </label>
            <textarea
              id="topicBody"
              name="corpo"
              className="form-control"
              rows={6}
              minLength={20}
              maxLength={5000}
              required
            />
          </div>
          <p className="forum-hint">
            Todo envio passa pela mediação do grupo de pesquisa antes de ficar público. Não publique dados
            sigilosos de empresas ou dados pessoais.
          </p>
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
            {sending ? "Enviando..." : "Enviar para moderação"}
          </button>
        </form>
      )}

      {data && data.meus.length > 0 && (
        <section className="forum-mine" aria-label="Seus envios">
          <h3 className="student-group-title">Seus envios</h3>
          <ul className="forum-list">
            {data.meus.map((topic) => (
              <TopicRow key={topic.id} topic={topic} showStatus />
            ))}
          </ul>
        </section>
      )}

      {loadError && <p className="empty-state">{loadError}</p>}
      {!data && !loadError && <p className="empty-state">Carregando...</p>}
      {data &&
        (data.topicos.length ? (
          <ul className="forum-list">
            {data.topicos.map((topic) => (
              <TopicRow key={topic.id} topic={topic} />
            ))}
          </ul>
        ) : (
          <p className="empty-state">Nenhum tópico publicado ainda. Que tal começar uma discussão?</p>
        ))}

      {data && data.paginas > 1 && (
        <nav className="forum-pages" aria-label="Páginas">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </button>
          <span>
            Página {data.pagina} de {data.paginas}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagina >= data.paginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </button>
        </nav>
      )}
    </div>
  );
}

function TopicRow({ topic, showStatus = false }: { topic: TopicSummary; showStatus?: boolean }) {
  return (
    <li>
      <Link
        href={forumTopicUrl(topic.id)}
        className={`card-glass forum-topic${topic.fixado ? " pinned" : ""}`}
      >
        <div className="forum-topic-meta">
          <span className="forum-tag">{topic.categoriaLabel}</span>
          {topic.fixado && <span className="forum-tag forum-tag-pinned">Fixado</span>}
          {showStatus && (
            <span className={`forum-status forum-status-${topic.status}`}>{STATUS_LABEL[topic.status]}</span>
          )}
        </div>
        <h3 className="forum-topic-title">{topic.titulo}</h3>
        <p className="forum-topic-excerpt">{topic.trecho}</p>
        {showStatus && topic.status === "recusado" && topic.motivo && (
          <p className="forum-topic-reason">Motivo: {topic.motivo}</p>
        )}
        <p className="forum-topic-footer">
          {topic.autor} · {formatForumDate(topic.criadoEm)} · {topic.respostas}{" "}
          {topic.respostas === 1 ? "resposta" : "respostas"}
        </p>
      </Link>
    </li>
  );
}
