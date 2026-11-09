"use client";

/**
 * Painel pessoal da Área do aluno (Etapas 7 e 8 do documento orientador).
 *
 * Modular, com menu lateral (no celular, uma barra rolável no topo), para não concentrar tudo
 * numa tela: visão geral, módulos, conquistas, ferramentas, histórico e configurações. Só mostra o que existe de fato: o perfil da sessão, os módulos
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
import { userKey } from "@/services/SessionUserStore";
import { signOutAccount } from "@/services/accountSession";
import type { ThematicModule } from "@/types/api";

import { StudentSettings } from "./StudentSettings";
import { StudentTools } from "./StudentTools";

type Section = "geral" | "modulos" | "conquistas" | "ferramentas" | "historico" | "configuracoes";

interface SectionLink {
  id: Section;
  label: string;
  icon: string;
}

/** Acesso rápido: o que a pessoa usa no dia a dia. */
const MAIN_SECTIONS: SectionLink[] = [
  { id: "geral", label: "Visão geral", icon: "🏠" },
  { id: "modulos", label: "Módulos", icon: "📘" },
  { id: "ferramentas", label: "Ferramentas", icon: "🧰" },
  { id: "conquistas", label: "Conquistas", icon: "🏅" },
];

/** Conta: separado do acesso rápido, como nos menus de perfil. */
const ACCOUNT_SECTIONS: SectionLink[] = [
  { id: "historico", label: "Histórico", icon: "🕘" },
  { id: "configuracoes", label: "Configurações", icon: "⚙️" },
];

const SECTIONS = [...MAIN_SECTIONS, ...ACCOUNT_SECTIONS];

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
  const key = user ? userKey(user) : null;
  const progress = useLearningProgress(key);
  const [tab, setTab] = useState<Section>("geral");

  useEffect(() => {
    if (key) learningProgressStore().recordAccess(key);
  }, [key]);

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
          <button type="button" className="btn btn-primary" onClick={() => openAuth("criar")}>
            Criar conta
          </button>
          <button type="button" className="btn btn-outline" onClick={() => openAuth("entrar")}>
            Entrar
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

  const current = SECTIONS.find((item) => item.id === tab) ?? SECTIONS[0]!;

  return (
    <div className="student-layout">
      <aside className="card-glass student-sidebar">
        <div className="student-profile">
          <div className="student-avatar" aria-hidden="true">
            {initials(user.nome)}
          </div>
          <div className="student-profile-copy">
            <h2 className="student-name">{user.nome}</h2>
            {user.perfil && <p className="student-role">{user.perfil}</p>}
            <span className="student-points-chip">
              {points.total} {points.total === 1 ? "ponto" : "pontos"}
            </span>
          </div>
        </div>

        <nav aria-label="Seções da área pessoal">
          <ul className="student-menu">
            {MAIN_SECTIONS.map((item) => (
              <li key={item.id}>
                <MenuButton item={item} active={tab === item.id} onSelect={setTab} />
              </li>
            ))}
          </ul>
        </nav>

        <details
          className="student-account"
          open={ACCOUNT_SECTIONS.some((item) => item.id === tab) || undefined}
        >
          <summary className="student-account-summary">
            <span aria-hidden="true">👤</span> Minha conta
          </summary>
          <ul className="student-menu student-account-menu">
            {ACCOUNT_SECTIONS.map((item) => (
              <li key={item.id}>
                <MenuButton item={item} active={tab === item.id} onSelect={setTab} />
              </li>
            ))}
            <li>
              <button
                type="button"
                className="student-menu-item student-signout"
                onClick={() => void signOutAccount()}
              >
                <span aria-hidden="true">↩</span>
                Sair
              </button>
            </li>
          </ul>
        </details>
      </aside>

      <div className="student-content">
        <h2 className="student-section-title">{current.label}</h2>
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
                <strong>{points.total}</strong> {points.total === 1 ? "ponto" : "pontos"}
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
                        onChange={() => learningProgressStore().toggleModule(userKey(user), mod.id)}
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
            <ul className="student-badges">
              {badges.map((badge) => (
                <li key={badge.id} className={`card-glass student-badge${badge.unlocked ? " unlocked" : ""}`}>
                  <span className="student-badge-icon" aria-hidden="true">
                    {badge.icon}
                  </span>
                  <div className="student-badge-copy">
                    <h4 className="student-badge-title">{badge.title}</h4>
                    <p className="student-badge-desc">{badge.description}</p>
                    {badge.unlocked ? (
                      <span className="student-badge-status">Conquistada</span>
                    ) : badge.progress ? (
                      <>
                        <progress
                          className="student-progress student-badge-progress"
                          value={badge.progress.current}
                          max={badge.progress.target}
                          aria-label={`Progresso: ${badge.progress.current} de ${badge.progress.target}`}
                        />
                        <span className="student-badge-status">
                          {badge.progress.current} de {badge.progress.target}
                        </span>
                      </>
                    ) : (
                      <span className="student-badge-status">Bloqueada</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <details className="card-glass student-score">
              <summary className="student-card-title">Como a pontuação é calculada</summary>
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
            </details>
          </>
        )}

        {tab === "ferramentas" && <StudentTools />}

        {tab === "configuracoes" && <StudentSettings user={user} profile={progress.profile} />}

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

        <p className="student-note">
          Seu progresso fica salvo neste navegador. Com o login por senha, ele passará a acompanhar sua conta
          em qualquer dispositivo.
        </p>
      </div>
    </div>
  );
}

function MenuButton({
  item,
  active,
  onSelect,
}: {
  item: SectionLink;
  active: boolean;
  onSelect: (id: Section) => void;
}) {
  return (
    <button
      type="button"
      className={`student-menu-item${active ? " active" : ""}`}
      aria-current={active ? "page" : undefined}
      onClick={() => onSelect(item.id)}
    >
      <span aria-hidden="true">{item.icon}</span>
      {item.label}
    </button>
  );
}
