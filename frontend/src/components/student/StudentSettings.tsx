"use client";

/**
 * Configurações da Área do aluno: dados do cadastro (editáveis), troca de senha, perfil
 * complementar opcional (biografia, interesses, link profissional) e controle dos dados
 * guardados neste navegador (apagar progresso e sair).
 *
 * Os dados cadastrais e a senha passam pela API autenticada (sessão do Django + CSRF); o
 * perfil complementar fica no navegador enquanto não há login com senha.
 */

import { type FormEvent, useEffect, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { type Account, accountService } from "@/services/AccountService";
import {
  type ProfileDetails,
  PROFILE_LIMITS,
  isSafeLink,
  learningProgressStore,
} from "@/services/LearningProgressStore";
import { type SessionUser, userKey } from "@/services/SessionUserStore";
import { applyAccount, clearAccountSession, signOutAccount } from "@/services/accountSession";

import { ProfileForm } from "./ProfileForm";

interface StudentSettingsProps {
  user: SessionUser;
  profile: ProfileDetails;
}

export function StudentSettings({ user, profile }: StudentSettingsProps) {
  const [status, setStatus] = useState<"idle" | "saved" | "invalid-link">("idle");
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState(false);

  // O espelho da sessão guarda só nome/perfil/e-mail; os demais dados vêm da API
  useEffect(() => {
    let active = true;
    accountService()
      .current()
      .then((current) => {
        if (active) setAccount(current);
      })
      .catch(() => {
        if (active) setAccountError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  function accountSaved(updated: Account) {
    setAccount(updated);
    applyAccount(updated); // reflete na hora no cabeçalho, no menu e nesta tela
  }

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
        {account ? (
          <ProfileForm account={account} onSaved={accountSaved} />
        ) : accountError ? (
          <>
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
            <p className="form-error" role="alert">
              Não foi possível carregar seus dados agora. Recarregue a página para editar.
            </p>
          </>
        ) : (
          <p className="student-card-detail" role="status">
            Carregando seus dados...
          </p>
        )}
      </section>

      <section className="card-glass student-settings-card">
        <h3 className="student-card-title">Alterar senha</h3>
        <PasswordForm />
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

type PasswordStatus = "idle" | "saving" | "error";

/** Troca de senha da conta logada (depois da troca é preciso entrar de novo). */
function PasswordForm() {
  const { openAuth } = usePlatform();
  const [status, setStatus] = useState<PasswordStatus>("idle");
  const [message, setMessage] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "");
    const nova = text("nova_senha");
    const confirmacao = text("nova_senha_confirmacao");
    if (nova !== confirmacao) {
      setStatus("error");
      setMessage("As senhas não conferem.");
      return;
    }
    setStatus("saving");
    setMessage("");
    try {
      await accountService().changePassword({
        senha_atual: text("senha_atual"),
        nova_senha: nova,
        nova_senha_confirmacao: confirmacao,
      });
      form.reset();
      // O servidor encerrou a sessão: limpa o espelho e já pede o login com a senha nova
      clearAccountSession();
      openAuth("entrar");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Não foi possível alterar a senha.");
    }
  }

  return (
    <form onSubmit={save} onChange={() => setStatus("idle")} aria-busy={status === "saving"}>
      <div className="form-group">
        <label className="form-label" htmlFor="currentPassword">
          Senha atual:
        </label>
        <input
          id="currentPassword"
          type="password"
          name="senha_atual"
          className="form-control"
          autoComplete="current-password"
          required
        />
      </div>
      <div className="student-form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="newPassword">
            Nova senha:
          </label>
          <input
            id="newPassword"
            type="password"
            name="nova_senha"
            className="form-control"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="confirmPassword">
            Confirmar nova senha:
          </label>
          <input
            id="confirmPassword"
            type="password"
            name="nova_senha_confirmacao"
            className="form-control"
            minLength={12}
            autoComplete="new-password"
            required
          />
        </div>
      </div>
      <p className="student-card-detail">A nova senha precisa ter pelo menos 12 caracteres.</p>
      <div className="student-settings-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={status === "saving"}>
          {status === "saving" ? "Alterando..." : "Alterar senha"}
        </button>
      </div>
      {status === "error" && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
    </form>
  );
}
