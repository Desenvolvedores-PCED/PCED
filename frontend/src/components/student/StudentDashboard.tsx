"use client";

/**
 * Painel pessoal da Área do aluno (Etapa 7 do documento orientador).
 *
 * Modular, em abas, para não concentrar tudo numa tela: visão geral, módulos, ferramentas e
 * histórico. Só mostra o que existe de fato: o perfil da sessão, os módulos temáticos vindos
 * da API e o progresso que a própria pessoa marcou neste navegador. Atividades, fóruns e
 * conquistas aparecem como próximas etapas, sem dados simulados.
 */

import Link from "next/link";
import { useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { useLearningProgress } from "@/hooks/useLearningProgress";
import { useSessionUser } from "@/hooks/useSessionUser";
import { ROUTES } from "@/lib/routes";
import { initials } from "@/lib/text";
import { learningProgressStore } from "@/services/LearningProgressStore";
import type { ThematicModule } from "@/types/api";

type Tab = "geral" | "modulos" | "ferramentas" | "historico";

const TABS: { id: Tab; label: string }[] = [
  { id: "geral", label: "Visão geral" },
  { id: "modulos", label: "Módulos" },
  { id: "ferramentas", label: "Ferramentas" },
  { id: "historico", label: "Histórico" },
];

const TOOLS = [
  {
    href: ROUTES.simulator,
    icon: "🥽",
    title: "Ambientes em RV",
    desc: "Gêmeos digitais de Quiambina e Fazenda Mamoeiro.",
  },
  {
    href: `${ROUTES.platform}#screening`,
    icon: "🧪",
    title: "Screening Multicritério",
    desc: "Avalie novos usos do subsolo com pesos e filtros Go/No-Go.",
  },
  {
    href: `${ROUTES.platform}#agente-geologico`,
    icon: "🤖",
    title: "Agente Geológico",
    desc: "Predição de propriedades e relatório técnico preliminar.",
  },
  {
    href: ROUTES.regulatory,
    icon: "⚖️",
    title: "Regulação ANP",
    desc: "Ciclo regulatório de E&P em módulos e fluxogramas.",
  },
  {
    href: `${ROUTES.platform}#mapa-bacia`,
    icon: "🗺️",
    title: "Mapa da Bacia",
    desc: "Campos terrestres da Bacia do Recôncavo.",
  },
];

const UPCOMING = ["Atividades e exercícios", "Fóruns e participação", "Conquistas e desafios"];

const DAY_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
  year: "numeric",
});

/** "2026-11-08" → "domingo, 08 de novembro de 2026" (data local, sem fuso). */
function formatDay(day: string): string {
  const [y = 1970, m = 1, d = 1] = day.split("-").map(Number);
  return DAY_FORMAT.format(new Date(y, m - 1, d));
}

interface StudentDashboardProps {
  /** Módulos temáticos da API (null quando o servidor de dados não respondeu). */
  modules: ThematicModule[] | null;
}

export function StudentDashboard({ modules }: StudentDashboardProps) {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  const progress = useLearningProgress(user?.nome ?? null);
  const [tab, setTab] = useState<Tab>("geral");

  useEffect(() => {
    if (user) learningProgressStore().recordAccess(user.nome);
  }, [user]);

  if (!user) {
    return (
      <section className="card-glass student-gate">
        <span className="student-gate-icon" aria-hidden="true">
          🎓
        </span>
        <h2 className="section-title">Sua área pessoal no Campo Escola Digital</h2>
        <p className="section-subtitle">
          Acompanhe os módulos que você estudou, acesse rapidamente as ferramentas e consulte seu histórico de
          acessos. Para isso, faça seu cadastro na plataforma.
        </p>
        <div className="student-gate-actions">
          <button type="button" className="btn btn-primary" onClick={openAuth}>
            Fazer cadastro
          </button>
          <Link href={ROUTES.platform} className="btn btn-secondary">
            Explorar conteúdos abertos
          </Link>
        </div>
      </section>
    );
  }

  const known = new Set(modules?.map((mod) => mod.id) ?? []);
  const completed = progress.completedModules.filter((id) => known.has(id)).length;
  const total = modules?.length ?? 0;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  return (
    <>
      <section className="card-glass student-profile">
        <div className="student-avatar" aria-hidden="true">
          {initials(user.nome)}
        </div>
        <div>
          <h2 className="student-name">{user.nome}</h2>
          {user.perfil && <p className="student-role">{user.perfil}</p>}
        </div>
      </section>

      <div className="student-tabs" role="tablist" aria-label="Seções da área pessoal">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`painel-${item.id}`}
            className={`student-tab${tab === item.id ? " active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`painel-${tab}`} aria-labelledby={`tab-${tab}`} className="student-panel">
        {tab === "geral" && (
          <div className="student-grid">
            <div className="card-glass student-card">
              <h3 className="student-card-title">Progresso nos módulos</h3>
              {total ? (
                <>
                  <p className="student-metric">
                    <strong>{completed}</strong> de {total} módulos estudados
                  </p>
                  <progress className="student-progress" value={completed} max={total} aria-label="Progresso">
                    {percent}%
                  </progress>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab("modulos")}>
                    Ver módulos
                  </button>
                </>
              ) : (
                <p className="empty-state">Módulos indisponíveis no momento.</p>
              )}
            </div>
            <div className="card-glass student-card">
              <h3 className="student-card-title">Acessos recentes</h3>
              <p className="student-metric">
                <strong>{progress.accessDays.length}</strong>{" "}
                {progress.accessDays.length === 1 ? "dia de acesso registrado" : "dias de acesso registrados"}
              </p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab("historico")}>
                Ver histórico
              </button>
            </div>
            <div className="card-glass student-card">
              <h3 className="student-card-title">Em desenvolvimento</h3>
              <ul className="student-upcoming">
                {UPCOMING.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {tab === "modulos" &&
          (modules?.length ? (
            <ul className="student-modules">
              {modules.map((mod, index) => {
                const done = progress.completedModules.includes(mod.id);
                return (
                  <li key={mod.id} className={`card-glass student-module${done ? " done" : ""}`}>
                    <div className="module-index">{index + 1}</div>
                    <div className="student-module-copy">
                      <h4 className="module-title">{mod.titulo}</h4>
                      <p className="module-summary-text">{mod.resumo}</p>
                    </div>
                    <label className="student-module-check">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => learningProgressStore().toggleModule(user.nome, mod.id)}
                      />
                      <span>Estudado</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="empty-state">Módulos indisponíveis no momento.</p>
          ))}

        {tab === "ferramentas" && (
          <div className="platform-hub-grid">
            {TOOLS.map((tool) => (
              <Link key={tool.title} href={tool.href} className="platform-hub-card">
                <span className="platform-hub-icon" aria-hidden="true">
                  {tool.icon}
                </span>
                <h3 className="platform-hub-title">{tool.title}</h3>
                <p className="platform-hub-desc">{tool.desc}</p>
                <span className="platform-hub-link">Abrir →</span>
              </Link>
            ))}
          </div>
        )}

        {tab === "historico" &&
          (progress.accessDays.length ? (
            <ol className="card-glass student-history">
              {progress.accessDays.map((day) => (
                <li key={day}>{formatDay(day)}</li>
              ))}
            </ol>
          ) : (
            <p className="empty-state">Nenhum acesso registrado ainda.</p>
          ))}
      </div>

      <p className="student-note">
        Seu progresso fica salvo neste navegador. Com o login por senha, ele passará a acompanhar sua conta em
        qualquer dispositivo.
      </p>
    </>
  );
}
