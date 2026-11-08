"use client";

/**
 * Modal do cadastro unificado da plataforma (Etapa 6 do documento orientador).
 *
 * Uma identidade só para estudantes, docentes, pesquisadores, profissionais e representantes
 * de organizações. Duas modalidades:
 * - Pessoa física: perfil individual, com dados acadêmicos quando fizer sentido;
 * - Empresa ou instituição: cadastro feito por um(a) representante identificado(a) — a
 *   organização não usa conta compartilhada no lugar dos perfis individuais.
 *
 * Só são pedidos dados com finalidade clara; o resto fica em "Informações complementares".
 * O aceite do termo de uso e da política de privacidade é obrigatório: o servidor registra a
 * versão do termo ativo e a data do aceite. Envia para POST /api/rv-access/ (RegistrationService)
 * e guarda nome e perfil no SessionUserStore para o cabeçalho.
 */

import Link from "next/link";
import { type FormEvent, useState } from "react";

import { ApiError, firstErrorMessage } from "@/lib/api/ApiClient";
import { ROUTES } from "@/lib/routes";
import { RegistrationService } from "@/services/RegistrationService";
import { sessionUserStore } from "@/services/SessionUserStore";
import type { AccountType, EducationLevel, ProfileCategory, RvAccessPayload } from "@/types/api";

import { CloseButton, Modal } from "./Modal";

interface Option<T extends string> {
  value: T;
  label: string;
}

const ACCOUNT_TYPES: Option<AccountType>[] = [
  { value: "individual", label: "Pessoa física" },
  { value: "institucional", label: "Empresa ou instituição" },
];

const INDIVIDUAL_CATEGORIES: Option<ProfileCategory>[] = [
  { value: "estudante", label: "Estudante" },
  { value: "docente", label: "Docente" },
  { value: "pesquisador", label: "Pesquisador(a)" },
  { value: "profissional", label: "Profissional da indústria" },
  { value: "outro", label: "Outro" },
];

const INSTITUTIONAL_CATEGORIES: Option<ProfileCategory>[] = [
  { value: "empresa", label: "Representante de empresa" },
  { value: "orgao_publico", label: "Representante de órgão ou instituição pública" },
];

const EDUCATION_LEVELS: Option<EducationLevel>[] = [
  { value: "tecnico", label: "Técnico" },
  { value: "graduacao", label: "Graduação" },
  { value: "especializacao", label: "Especialização" },
  { value: "mestrado", label: "Mestrado" },
  { value: "doutorado", label: "Doutorado" },
];

/** Perfis em que curso e nível de formação ajudam a contextualizar o uso. */
const ACADEMIC: ReadonlySet<ProfileCategory> = new Set(["estudante", "docente", "pesquisador"]);

const registration = new RegistrationService();

type Origin = NonNullable<RvAccessPayload["origem"]>;

interface AuthCopy {
  icon?: string;
  title: string;
  intro: string;
  submit: string;
}

const PLATFORM_COPY: AuthCopy = {
  title: "Cadastro na Plataforma PCED",
  intro:
    "Crie seu perfil para usar as funcionalidades restritas: ambientes imersivos em RV, análises com " +
    "dados próprios e histórico individual. Os conteúdos públicos continuam abertos sem cadastro.",
  submit: "Concluir cadastro",
};

/** Textos do modal por página; as que não estão aqui usam os da plataforma. */
const COPY: Partial<Record<Origin, AuthCopy>> = {
  pced: PLATFORM_COPY,
  rv: {
    icon: "🔐",
    title: "Cadastro para Acesso RV",
    intro:
      "Crie seu perfil para liberar a conexão com dispositivos VR (Meta Quest/HTC), salas multiusuário " +
      "e telemetria em tempo real.",
    submit: "Concluir cadastro e conectar",
  },
};

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** Página de onde veio o cadastro (estatística no admin). */
  origin: Origin;
  /** Abre o termo de uso por cima do cadastro; sem ele, o link leva ao rodapé da plataforma. */
  onReadTerms?: () => void;
}

/** Mensagem legível de um erro do cadastro. */
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status >= 500)
      return "O servidor não conseguiu concluir o cadastro agora. Tente novamente em instantes.";
    return firstErrorMessage(err.body) ?? err.message;
  }
  return "Não foi possível concluir o cadastro. Tente novamente.";
}

export function AuthModal({ open, onClose, origin, onReadTerms }: AuthModalProps) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountType, setAccountType] = useState<AccountType>("individual");
  const [category, setCategory] = useState<ProfileCategory | "">("");
  const copy = COPY[origin] ?? PLATFORM_COPY;

  const institutional = accountType === "institucional";
  const categories = institutional ? INSTITUTIONAL_CATEGORIES : INDIVIDUAL_CATEGORIES;
  const academic = !institutional && category !== "" && ACADEMIC.has(category);

  const close = () => {
    setError(null);
    onClose();
  };

  function changeAccountType(value: AccountType) {
    setAccountType(value);
    setCategory("");
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();

    setSending(true);
    setError(null);
    try {
      const result = await registration.registerRvAccess({
        nome: text("nome"),
        email: text("email"),
        instituicao: text("instituicao"),
        tipo_conta: accountType,
        categoria: category,
        cargo: text("cargo"),
        area_atuacao: text("area_atuacao"),
        curso: academic ? text("curso") : "",
        nivel_formacao: academic ? (text("nivel_formacao") as EducationLevel | "") : "",
        pais: text("pais"),
        estado: text("estado"),
        aceite_termos: data.get("aceite_termos") === "on",
        origem: origin,
      });
      sessionUserStore().signIn({ nome: result.nome, perfil: result.perfil });
      form.reset();
      setAccountType("individual");
      setCategory("");
      close();
      alert(`Bem-vindo(a), ${result.nome}! Seu cadastro na plataforma foi concluído.`);
    } catch (err) {
      console.error(err);
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal open={open} onClose={close} labelledBy="authModalTitle">
      <div className="modal-container modal-container-narrow">
        <div className="modal-header">
          <h3 id="authModalTitle">
            {copy.icon && <span aria-hidden="true">{copy.icon}</span>} {copy.title}
          </h3>
          <CloseButton onClick={close} />
        </div>
        <div className="modal-body">
          <p className="auth-intro">{copy.intro}</p>

          <form onSubmit={submit}>
            <fieldset className="auth-account-type">
              <legend className="form-label">Tipo de cadastro:</legend>
              <div className="auth-segmented">
                {ACCOUNT_TYPES.map((type) => (
                  <label key={type.value} className="auth-segment">
                    <input
                      type="radio"
                      name="tipo_conta"
                      value={type.value}
                      checked={accountType === type.value}
                      onChange={() => changeAccountType(type.value)}
                    />
                    <span>{type.label}</span>
                  </label>
                ))}
              </div>
              {institutional && (
                <p className="auth-hint">
                  O cadastro institucional é feito por um(a) representante identificado(a). Cada colaborador
                  mantém seu próprio perfil individual.
                </p>
              )}
            </fieldset>

            <div className="form-group">
              <label className="form-label" htmlFor="authName">
                {institutional ? "Nome do(a) representante:" : "Nome completo:"}
              </label>
              <input
                id="authName"
                data-autofocus
                type="text"
                name="nome"
                className="form-control"
                placeholder="Seu nome"
                autoComplete="name"
                maxLength={200}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="authEmail">
                {institutional ? "E-mail institucional:" : "E-mail:"}
              </label>
              <input
                id="authEmail"
                type="email"
                name="email"
                className="form-control"
                placeholder="nome@instituicao.com.br"
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="authCategory">
                Tipo de perfil:
              </label>
              <select
                id="authCategory"
                name="categoria"
                className="form-control"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProfileCategory | "")}
                required
              >
                <option value="" disabled>
                  Selecione
                </option>
                {categories.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="authInstitution">
                {institutional ? "Organização:" : "Instituição, universidade ou empresa:"}
              </label>
              <input
                id="authInstitution"
                type="text"
                name="instituicao"
                className="form-control"
                placeholder="SENAI CIMATEC, universidade, operadora..."
                autoComplete="organization"
                maxLength={200}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="authRole">
                {institutional ? "Cargo do(a) representante:" : "Cargo ou função (opcional):"}
              </label>
              <input
                id="authRole"
                type="text"
                name="cargo"
                className="form-control"
                autoComplete="organization-title"
                maxLength={150}
                required={institutional}
              />
            </div>

            {academic && (
              <div className="auth-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="authCourse">
                    Curso ou formação (opcional):
                  </label>
                  <input id="authCourse" type="text" name="curso" className="form-control" maxLength={150} />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="authLevel">
                    Nível (opcional):
                  </label>
                  <select id="authLevel" name="nivel_formacao" className="form-control" defaultValue="">
                    <option value="">—</option>
                    {EDUCATION_LEVELS.map((level) => (
                      <option key={level.value} value={level.value}>
                        {level.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <details className="auth-optional">
              <summary>Informações complementares (opcional)</summary>
              <div className="form-group">
                <label className="form-label" htmlFor="authArea">
                  Área de atuação:
                </label>
                <input
                  id="authArea"
                  type="text"
                  name="area_atuacao"
                  className="form-control"
                  placeholder="Reservatórios, regulação, CCUS..."
                  maxLength={150}
                />
              </div>
              <div className="auth-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="authCountry">
                    País:
                  </label>
                  <input
                    id="authCountry"
                    type="text"
                    name="pais"
                    className="form-control"
                    autoComplete="country-name"
                    maxLength={80}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="authState">
                    Estado:
                  </label>
                  <input
                    id="authState"
                    type="text"
                    name="estado"
                    className="form-control"
                    autoComplete="address-level1"
                    maxLength={80}
                  />
                </div>
              </div>
            </details>

            <label className="auth-consent">
              <input type="checkbox" name="aceite_termos" required />
              <span>
                Li e aceito o{" "}
                {onReadTerms ? (
                  <button type="button" className="auth-link" onClick={onReadTerms}>
                    termo de uso e a política de privacidade
                  </button>
                ) : (
                  <Link
                    href={`${ROUTES.platform}#rodape`}
                    target="_blank"
                    rel="noopener"
                    className="auth-link"
                  >
                    termo de uso e a política de privacidade
                  </Link>
                )}
                . Meus dados são usados apenas para identificar o acesso às ferramentas, conforme a LGPD.
              </span>
            </label>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="btn btn-primary auth-submit" disabled={sending}>
              {sending ? "Enviando..." : copy.submit}
            </button>
          </form>
        </div>
      </div>
    </Modal>
  );
}
