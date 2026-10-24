"use client";

/**
 * Modal de cadastro para acesso aos ambientes em RV.
 *
 * Envia o formulário para POST /api/rv-access/ (RegistrationService). Depois do cadastro, o
 * nome da pessoa fica no SessionUserStore e o botão do cabeçalho passa a mostrá-lo.
 * Erros do servidor (validação, 429 por excesso de cadastros) aparecem no próprio formulário.
 */

import { type FormEvent, useState } from "react";

import { ApiError, firstErrorMessage } from "@/lib/api/ApiClient";
import { RegistrationService } from "@/services/RegistrationService";
import { sessionUserStore } from "@/services/SessionUserStore";
import type { RvAccessPayload, RvProfile } from "@/types/api";

import { CloseButton, Modal } from "./Modal";

const PROFILES: { value: RvProfile; label: string }[] = [
  { value: "Estudante/Docente", label: "Estudante ou Docente" },
  { value: "Operador Independente", label: "Operador Independente (Indústria)" },
  { value: "Pesquisador P&D", label: "Pesquisador de Centro de P&D" },
  { value: "Fornecedor", label: "Fornecedor de Bens e Serviços" },
  { value: "Regulador", label: "Órgão Público / Regulador (ANP)" },
];

const registration = new RegistrationService();

type Origin = NonNullable<RvAccessPayload["origem"]>;

interface AuthCopy {
  icon?: string;
  title: string;
  intro: string;
  email: string;
  submit: string;
  /** Mostra o seletor de perfil (sem ele, o back-end usa o perfil padrão). */
  profile: boolean;
}

const PLATFORM_COPY: AuthCopy = {
  title: "Cadastro de Acesso aos Ambientes RV",
  intro:
    "Cadastre seu perfil técnico para desbloquear as salas virtuais multiusuário e download dos builds 3D WebGL dos campos de petróleo e gás.",
  email: "E-mail Institucional ou Profissional:",
  submit: "Entrar e Liberar Acesso RV",
  profile: true,
};

/** Textos do modal por página; as que não estão aqui usam os da plataforma. */
const COPY: Partial<Record<Origin, AuthCopy>> = {
  pced: PLATFORM_COPY,
  rv: {
    icon: "🔐",
    title: "Autenticação para Acesso RV",
    intro:
      "Cadastre seu perfil técnico para liberar a conexão com dispositivos VR (Meta Quest/HTC) e telemetria em tempo real.",
    email: "E-mail Profissional:",
    submit: "Entrar e Conectar",
    profile: false,
  },
};

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  /** Página de onde veio o cadastro (estatística no admin). */
  origin: Origin;
}

/** Mensagem legível de um erro do cadastro. */
function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return firstErrorMessage(err.body) ?? err.message;
  return "Não foi possível concluir o cadastro. Tente novamente.";
}

export function AuthModal({ open, onClose, origin }: AuthModalProps) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copy = COPY[origin] ?? PLATFORM_COPY;

  const close = () => {
    setError(null);
    onClose();
  };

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
        perfil: text("perfil") as RvProfile | "",
        origem: origin,
      });
      sessionUserStore().signIn({ nome: result.nome, perfil: result.perfil });
      form.reset();
      close();
      alert(
        `Bem-vindo(a), ${result.nome}! Seu acesso aos Ambientes Imersivos em RV de Alta Resolução foi ativado com sucesso.`,
      );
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
            <div className="form-group">
              <label className="form-label" htmlFor="authName">
                Nome Completo:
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
                {copy.email}
              </label>
              <input
                id="authEmail"
                type="email"
                name="email"
                className="form-control"
                placeholder="nome@empresa.com.br"
                autoComplete="email"
                maxLength={254}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="authInstitution">
                Instituição / Empresa:
              </label>
              <input
                id="authInstitution"
                type="text"
                name="instituicao"
                className="form-control"
                placeholder="UFBA, SENAI CIMATEC, Operadora..."
                autoComplete="organization"
                maxLength={200}
                required
              />
            </div>

            {copy.profile && (
              <div className="form-group">
                <label className="form-label" htmlFor="authProfile">
                  Perfil de Acesso:
                </label>
                <select id="authProfile" name="perfil" className="form-control">
                  {PROFILES.map((profile) => (
                    <option key={profile.value} value={profile.value}>
                      {profile.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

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
