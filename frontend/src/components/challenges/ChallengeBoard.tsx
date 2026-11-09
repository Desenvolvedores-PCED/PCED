"use client";

/**
 * Fórum das empresas ("/desafios"): desafios e publicações de empresas e instituições, com
 * filtro por situação, os envios da própria conta que aguardam moderação, os desafios em
 * que a pessoa participa e o formulário de nova publicação (só contas institucionais).
 */

import Link from "next/link";
import { useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { useSessionUser } from "@/hooks/useSessionUser";
import { challengeUrl } from "@/lib/routes";
import {
  type ChallengeFilter,
  type ChallengeList,
  type ChallengeSummary,
  challengeService,
  formatDeadline,
} from "@/services/ChallengeService";
import { STATUS_LABEL } from "@/services/ForumService";

import { ChallengeForm } from "./ChallengeForm";
import { errorMessage } from "./messages";

const FILTERS: { id: ChallengeFilter; label: string }[] = [
  { id: "", label: "Todos" },
  { id: "abertos", label: "Desafios abertos" },
  { id: "encerrados", label: "Desafios encerrados" },
  { id: "post", label: "Publicações" },
];

export function ChallengeBoard() {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  const [filtro, setFiltro] = useState<ChallengeFilter>("");
  const [pagina, setPagina] = useState(1);
  const [data, setData] = useState<ChallengeList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Recarrega ao trocar filtro/página, ao publicar e quando a pessoa entra ou sai da conta
  useEffect(() => {
    let alive = true;
    challengeService
      .list(filtro, pagina)
      .then((result) => {
        if (!alive) return;
        setData(result);
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (alive) setLoadError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [filtro, pagina, user, reloadKey]);

  function choose(next: ChallengeFilter) {
    setFiltro(next);
    setPagina(1);
  }

  return (
    <div className="forum">
      <div className="forum-toolbar">
        <div className="forum-filters" role="group" aria-label="Filtrar publicações">
          {FILTERS.map((f) => (
            <button
              key={f.id || "todos"}
              type="button"
              className={`forum-chip${filtro === f.id ? " active" : ""}`}
              aria-pressed={filtro === f.id}
              onClick={() => choose(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        {!user ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth("entrar")}>
            Entrar para participar
          </button>
        ) : (
          data?.podePublicar && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setWriting((v) => !v)}>
              {writing ? "Cancelar" : "Nova publicação"}
            </button>
          )
        )}
      </div>

      {data && (
        <p className="challenge-total">
          <strong>{data.totalDesafios}</strong>{" "}
          {data.totalDesafios === 1 ? "desafio já lançado" : "desafios já lançados"} na plataforma.
          {user && !data.podePublicar && " Só contas de empresas e instituições publicam aqui."}
        </p>
      )}

      {notice && (
        <p className="forum-notice" role="status">
          {notice}
        </p>
      )}

      {writing && data?.podePublicar && (
        <ChallengeForm
          methods={data.formasEnvio}
          onCreated={() => {
            setWriting(false);
            setNotice("Publicação enviada! Ela aparece para todos depois de aprovada pela mediação.");
            setReloadKey((k) => k + 1);
          }}
        />
      )}

      {data && data.minhas.length > 0 && (
        <section className="forum-mine" aria-label="Seus envios">
          <h3 className="student-group-title">Seus envios</h3>
          <ul className="forum-list">
            {data.minhas.map((item) => (
              <ChallengeRow key={item.id} item={item} showStatus />
            ))}
          </ul>
        </section>
      )}

      {data && data.participando.length > 0 && (
        <section className="forum-mine" aria-label="Desafios em que você participa">
          <h3 className="student-group-title">Desafios em que você participa</h3>
          <ul className="forum-list">
            {data.participando.map((item) => (
              <ChallengeRow key={item.id} item={item} />
            ))}
          </ul>
        </section>
      )}

      {loadError && <p className="empty-state">{loadError}</p>}
      {!data && !loadError && <p className="empty-state">Carregando...</p>}
      {data &&
        (data.publicacoes.length ? (
          <ul className="forum-list">
            {data.publicacoes.map((item) => (
              <ChallengeRow key={item.id} item={item} />
            ))}
          </ul>
        ) : (
          <p className="empty-state">Nenhuma publicação por aqui ainda.</p>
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

export function ChallengeBadges({
  item,
  showStatus = false,
}: {
  item: ChallengeSummary;
  showStatus?: boolean;
}) {
  return (
    <div className="forum-topic-meta">
      <span className="forum-tag">{item.tipoLabel}</span>
      {item.tipo === "desafio" && (
        <span
          className={`challenge-badge ${item.encerrado ? "challenge-badge-closed" : "challenge-badge-open"}`}
        >
          {item.encerrado ? "Encerrado" : "Aberto"}
        </span>
      )}
      {showStatus && item.status !== "publicado" && (
        <span className={`forum-status forum-status-${item.status}`}>{STATUS_LABEL[item.status]}</span>
      )}
    </div>
  );
}

function ChallengeRow({ item, showStatus = false }: { item: ChallengeSummary; showStatus?: boolean }) {
  return (
    <li>
      <Link href={challengeUrl(item.id)} className="card-glass forum-topic">
        <ChallengeBadges item={item} showStatus={showStatus} />
        <h3 className="forum-topic-title">{item.titulo}</h3>
        <p className="forum-topic-excerpt">{item.resumo}</p>
        {showStatus && item.status === "recusado" && item.motivo && (
          <p className="forum-topic-reason">Motivo: {item.motivo}</p>
        )}
        <p className="forum-topic-footer">
          {item.organizacao}
          {item.prazoEntrega &&
            ` · ${item.encerrado ? "encerrou em" : "entrega até"} ${formatDeadline(item.prazoEntrega)}`}
          {item.tipo === "desafio" &&
            ` · ${item.participantes} ${item.participantes === 1 ? "participante" : "participantes"}`}
        </p>
      </Link>
    </li>
  );
}
