"use client";

/**
 * Painel pessoal da Área do aluno (Etapas 7 e 8 do documento orientador).
 *
 * Modular, em abas, para não concentrar tudo numa tela: visão geral, módulos, conquistas,
 * ferramentas e histórico. Só mostra o que existe de fato: o perfil da sessão, os módulos
 * temáticos vindos da API e o progresso registrado neste navegador (módulos marcados, dias de
 * acesso e atividades práticas feitas nas ferramentas). Desafios e fóruns aparecem como
 * próximas etapas, sem dados simulados.
 */

import Link from "next/link";
import { useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import {
  ACTIVITY_LABELS,
  POINTS,
  achievements,
  bestStreak,
  currentStreak,
  score,
} from "@/domain/learning/gamification";
import { useLearningProgress } from "@/hooks/useLearningProgress";
import { useSessionUser } from "@/hooks/useSessionUser";
import { ROUTES } from "@/lib/routes";
import { initials } from "@/lib/text";
import { learningProgressStore, localDay } from "@/services/LearningProgressStore";
import type { ThematicModule } from "@/types/api";

type Tab = "geral" | "modulos" | "conquistas" | "ferramentas" | "historico";

const TABS: { id: Tab; label: string }[] = [
  { id: "geral", label: "Visão geral" },
  { id: "modulos", label: "Módulos" },
  { id: "conquistas", label: "Conquistas" },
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

const UPCOMING = ["Exercícios e questões", "Desafios propostos", "Fóruns e colaboração"];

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
  const today = localDay();
  const streak = currentStreak(progress.accessDays, today);
  const best = bestStreak(progress.accessDays);
  const points = score(progress, known);
  const badges = achievements(progress, known, today);
  const unlocked = badges.filter((badge) => badge.unlocked).length;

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
              <h3 className="student-card-title">Pontuação</h3>
              <p className="student-metric">
                <strong>{points.total}</strong> pontos
              </p>
              <p className="student-card-detail">
                {unlocked} de {badges.length} conquistas
              </p>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setTab("conquistas")}>
                Ver conquistas
              </button>
            </div>
            <div className="card-glass student-card">
              <h3 className="student-card-title">Continuidade</h3>
              <p className="student-metric">
                <strong>{streak}</strong> {streak === 1 ? "dia seguido" : "dias seguidos"}
              </p>
              <p className="student-card-detail">
                {progress.accessDays.length}{" "}
                {progress.accessDays.length === 1 ? "dia de acesso registrado" : "dias de acesso registrados"}
                {best > 1 && ` · recorde de ${best} dias`}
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

        {tab === "conquistas" && (
          <>
            <div className="card-glass student-score">
              <h3 className="student-card-title">Como a pontuação é calculada</h3>
              <ul className="student-score-rules">
                <li>
                  Módulo estudado: <strong>{POINTS.module} pontos</strong> ({points.modules})
                </li>
                <li>
                  Atividade prática nas ferramentas (uma por tipo e por dia):{" "}
                  <strong>{POINTS.activity} pontos</strong> ({points.activities})
                </li>
                <li>
                  Dia de acesso: <strong>{POINTS.accessDay} ponto</strong> ({points.access})
                </li>
              </ul>
            </div>
            <ul className="student-badges">
              {badges.map((badge) => (
                <li key={badge.id} className={`card-glass student-badge${badge.unlocked ? " unlocked" : ""}`}>
                  <span className="student-badge-icon" aria-hidden="true">
                    {badge.icon}
                  </span>
                  <div>
                    <h4 className="student-badge-title">{badge.title}</h4>
                    <p className="student-badge-desc">{badge.description}</p>
                    <span className="student-badge-status">
                      {badge.unlocked ? "Conquistada" : "Bloqueada"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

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
              {progress.accessDays.map((day) => {
                const done = progress.activities.filter((activity) => activity.day === day);
                return (
                  <li key={day}>
                    {formatDay(day)}
                    {done.length > 0 && (
                      <ul className="student-history-activities">
                        {done.map((activity) => (
                          <li key={activity.type}>{ACTIVITY_LABELS[activity.type]}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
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
