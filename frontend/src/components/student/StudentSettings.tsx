"use client";

/**
 * Configurações da Área do aluno: dados do cadastro (somente leitura), perfil complementar
 * opcional (biografia, interesses, link profissional) e controle dos dados guardados neste
 * navegador (apagar progresso e sair).
 *
 * O perfil complementar fica no navegador enquanto não há login com senha: sem login, o
 * servidor não tem como saber se quem altera um cadastro é a própria pessoa.
 */

import { type FormEvent, useState } from "react";

import {
  type ProfileDetails,
  PROFILE_LIMITS,
  isSafeLink,
  learningProgressStore,
} from "@/services/LearningProgressStore";
import { type SessionUser, userKey } from "@/services/SessionUserStore";
import { signOutAccount } from "@/services/accountSession";

interface StudentSettingsProps {
  user: SessionUser;
  profile: ProfileDetails;
}

export function StudentSettings({ user, profile }: StudentSettingsProps) {
  const [status, setStatus] = useState<"idle" | "saved" | "invalid-link">("idle");

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const link = text("link");
    if (!isSafeLink(link)) {
      setStatus("invalid-link");
      return;
    }
    learningProgressStore().setProfile(userKey(user), {
      bio: text("bio"),
      interests: text("interests"),
      link,
    });
    setStatus("saved");
  }

  function clearProgress() {
    if (
      !window.confirm(
        "Apagar módulos marcados, conquistas e histórico deste navegador? Isso não pode ser desfeito.",
      )
    )
      return;
    learningProgressStore().clear(userKey(user));
  }

  return (
    <div className="student-settings">
      <section className="card-glass student-settings-card">
        <h3 className="student-card-title">Dados do cadastro</h3>
        <dl className="student-settings-data">
          <div>
            <dt>Nome</dt>
            <dd>{user.nome}</dd>
          </div>
          {user.email && (
            <div>
              <dt>E-mail</dt>
              <dd>{user.email}</dd>
            </div>
          )}
          {user.perfil && (
            <div>
              <dt>Perfil</dt>
              <dd>{user.perfil}</dd>
            </div>
          )}
        </dl>
        <p className="student-card-detail">
          A edição dos dados do cadastro (instituição, cargo, perfil) chegará numa próxima versão.
        </p>
      </section>

      <section className="card-glass student-settings-card">
        <h3 className="student-card-title">Perfil complementar (opcional)</h3>
        {/* key: reinicia o formulário quando o perfil salvo muda */}
        <form key={JSON.stringify(profile)} onSubmit={save} onChange={() => setStatus("idle")}>
          <div className="form-group">
            <label className="form-label" htmlFor="profileBio">
              Biografia:
            </label>
            <textarea
              id="profileBio"
              name="bio"
              className="form-control"
              rows={3}
              maxLength={PROFILE_LIMITS.bio}
              defaultValue={profile.bio}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="profileInterests">
              Áreas de interesse:
            </label>
            <input
              id="profileInterests"
              name="interests"
              className="form-control"
              placeholder="Reservatórios, CCUS, regulação..."
              maxLength={PROFILE_LIMITS.interests}
              defaultValue={profile.interests}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="profileLink">
              LinkedIn, Lattes ou página institucional:
            </label>
            <input
              id="profileLink"
              name="link"
              type="url"
              className="form-control"
              placeholder="https://"
              maxLength={PROFILE_LIMITS.link}
              defaultValue={profile.link}
            />
          </div>
          {status === "invalid-link" && (
            <p className="form-error" role="alert">
              Use um endereço que comece com https://
            </p>
          )}
          <div className="student-settings-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              Salvar perfil
            </button>
            {status === "saved" && (
              <span className="student-settings-saved" role="status">
                Perfil salvo.
              </span>
            )}
          </div>
        </form>
      </section>

      <section className="card-glass student-settings-card">
        <h3 className="student-card-title">Dados neste navegador</h3>
        <p className="student-card-detail">
          Seu progresso, conquistas e perfil complementar ficam salvos na sua conta e neste navegador. Você
          pode apagá-los ou sair da conta a qualquer momento.
        </p>
        <div className="student-settings-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={clearProgress}>
            Apagar meu progresso
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void signOutAccount()}>
            Sair
          </button>
        </div>
      </section>
    </div>
  );
}
