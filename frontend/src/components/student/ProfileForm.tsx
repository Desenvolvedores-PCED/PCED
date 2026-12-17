"use client";

/**
 * Formulário de edição dos dados cadastrais da conta logada.
 *
 * E-mail e categoria não são editáveis: o e-mail é o login e a categoria define o tipo de
 * conta no servidor. Os valores salvos voltam para a tela assim que a API responde (o
 * formulário é remontado com os dados novos), e a sessão do navegador é atualizada pelo
 * componente pai, sem exigir um novo login.
 */

import { type FormEvent, useState } from "react";

import { type Account, accountService } from "@/services/AccountService";
import type { AccountProfileUpdate, EducationLevel } from "@/types/api";

/** Mesmos rótulos do cadastro (AuthModal). */
const EDUCATION_LEVELS: { value: EducationLevel; label: string }[] = [
  { value: "tecnico", label: "Técnico" },
  { value: "graduacao", label: "Graduação" },
  { value: "especializacao", label: "Especialização" },
  { value: "mestrado", label: "Mestrado" },
  { value: "doutorado", label: "Doutorado" },
];

type Status = "idle" | "saving" | "saved" | "error";

interface ProfileFormProps {
  account: Account;
  /** Recebe a conta devolvida pela API depois de salvar. */
  onSaved: (account: Account) => void;
}

export function ProfileForm({ account, onSaved }: ProfileFormProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const institutional = account.tipoConta === "institucional";
  // Remonta o formulário quando os dados salvos mudam, para o defaultValue refletir a API
  const formKey = [
    account.nome,
    account.instituicao,
    account.cargo,
    account.areaAtuacao,
    account.curso,
    account.nivelFormacao,
    account.pais,
    account.estado,
  ].join("|");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const payload: AccountProfileUpdate = {
      nome: text("nome"),
      instituicao: text("instituicao"),
      cargo: text("cargo"),
      area_atuacao: text("area_atuacao"),
      curso: text("curso"),
      nivel_formacao: text("nivel_formacao") as EducationLevel | "",
      pais: text("pais"),
      estado: text("estado"),
    };
    setStatus("saving");
    setMessage("");
    try {
      const updated = await accountService().updateProfile(payload);
      onSaved(updated);
      setStatus("saved");
      setMessage("Dados atualizados.");
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Não foi possível salvar os dados.");
    }
  }

  return (
    <form key={formKey} onSubmit={save} onChange={() => setStatus("idle")} aria-busy={status === "saving"}>
      <div className="form-group">
        <label className="form-label" htmlFor="settingsEmail">
          E-mail (não editável):
        </label>
        <input
          id="settingsEmail"
          type="email"
          className="form-control"
          value={account.email}
          readOnly
          disabled
          autoComplete="email"
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="settingsName">
          Nome:
        </label>
        <input
          id="settingsName"
          type="text"
          name="nome"
          className="form-control"
          defaultValue={account.nome}
          minLength={3}
          maxLength={200}
          autoComplete="name"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="settingsInstitution">
          {institutional ? "Organização:" : "Instituição, universidade ou empresa:"}
        </label>
        <input
          id="settingsInstitution"
          type="text"
          name="instituicao"
          className="form-control"
          defaultValue={account.instituicao}
          maxLength={200}
          autoComplete="organization"
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="settingsRole">
          {institutional ? "Cargo do(a) representante:" : "Cargo ou função (opcional):"}
        </label>
        <input
          id="settingsRole"
          type="text"
          name="cargo"
          className="form-control"
          defaultValue={account.cargo}
          maxLength={150}
          autoComplete="organization-title"
          required={institutional}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="settingsArea">
          Área de atuação:
        </label>
        <input
          id="settingsArea"
          type="text"
          name="area_atuacao"
          className="form-control"
          defaultValue={account.areaAtuacao}
          placeholder="Reservatórios, regulação, CCUS..."
          maxLength={150}
        />
      </div>

      <div className="student-form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="settingsCourse">
            Curso ou formação:
          </label>
          <input
            id="settingsCourse"
            type="text"
            name="curso"
            className="form-control"
            defaultValue={account.curso}
            maxLength={150}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="settingsLevel">
            Nível de formação:
          </label>
          <select
            id="settingsLevel"
            name="nivel_formacao"
            className="form-control"
            defaultValue={account.nivelFormacao ?? ""}
          >
            <option value="">—</option>
            {EDUCATION_LEVELS.map((level) => (
              <option key={level.value} value={level.value}>
                {level.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="student-form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="settingsCountry">
            País:
          </label>
          <input
            id="settingsCountry"
            type="text"
            name="pais"
            className="form-control"
            defaultValue={account.pais}
            maxLength={80}
            autoComplete="country-name"
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="settingsState">
            Estado:
          </label>
          <input
            id="settingsState"
            type="text"
            name="estado"
            className="form-control"
            defaultValue={account.estado}
            maxLength={80}
            autoComplete="address-level1"
          />
        </div>
      </div>

      <div className="student-settings-actions">
        <button type="submit" className="btn btn-primary btn-sm" disabled={status === "saving"}>
          {status === "saving" ? "Salvando..." : "Salvar alterações"}
        </button>
        {status === "saved" && (
          <span className="student-settings-saved" role="status">
            {message}
          </span>
        )}
      </div>
      {status === "error" && (
        <p className="form-error" role="alert">
          {message}
        </p>
      )}
    </form>
  );
}
