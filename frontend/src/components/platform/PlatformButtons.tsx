"use client";

/**
 * Botões que acionam as ações compartilhadas da página (PlatformContext). São componentes
 * pequenos de cliente para que as seções em volta continuem sendo de servidor.
 */

import type { ReactNode } from "react";

import { useSessionUser } from "@/hooks/useSessionUser";
import { firstName } from "@/lib/text";

import { usePlatform } from "./PlatformContext";

interface ButtonProps {
  className: string;
  title?: string;
  children: ReactNode;
}

/** Abre o termo jurídico. */
export function LegalButton({ className, title, children }: ButtonProps) {
  const { openLegal } = usePlatform();
  return (
    <button type="button" className={className} title={title} onClick={openLegal}>
      {children}
    </button>
  );
}

/** Abre o cadastro RV. */
export function AuthButton({ className, title, children }: ButtonProps) {
  const { openAuth } = usePlatform();
  return (
    <button type="button" className={className} title={title} onClick={openAuth}>
      {children}
    </button>
  );
}

function UserIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.2c-4.4 0-8 2.2-8 5V21h16v-1.8c0-2.8-3.6-5-8-5z" />
    </svg>
  );
}

/** Botão "Entrar" do cabeçalho; depois do cadastro, mostra o primeiro nome da pessoa. */
export function HeaderAuthButton({ label = "Entrar" }: { label?: string }) {
  const { openAuth } = usePlatform();
  const user = useSessionUser();
  return (
    <button
      type="button"
      className={`btn-auth-header btn-open-auth${user ? " btn-cyan" : ""}`}
      title={user ? `Conectado como ${user.nome}` : "Cadastrar ou entrar para acessar os ambientes em RV"}
      onClick={openAuth}
    >
      <UserIcon /> <span className="auth-label">{user ? firstName(user.nome) : label}</span>
    </button>
  );
}

/** "Consultar Roteiro de Expansão" dos portais RV. */
export function RoadmapButton() {
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm rv-card-roadmap-btn"
      onClick={() => alert("Novos módulos de elevação serão adicionados nos próximos ciclos do PCED.")}
    >
      Consultar Roteiro de Expansão
    </button>
  );
}
