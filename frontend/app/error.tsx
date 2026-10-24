"use client";

/**
 * Erro inesperado ao renderizar uma página. O detalhe técnico fica no console/log do servidor;
 * na tela, só uma mensagem e a opção de tentar de novo (o digest ajuda a achar o erro no log).
 */

import Link from "next/link";
import { useEffect } from "react";

import { ROUTES } from "@/lib/routes";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="status-page">
      <div className="card-glass status-card" role="alert">
        <span className="section-tag tag-amber">Erro</span>
        <h1 className="status-title">Algo deu errado</h1>
        <p className="status-text">
          Não foi possível mostrar esta página agora. Tente novamente em instantes.
          {error.digest && <span className="status-code"> Código: {error.digest}</span>}
        </p>
        <div className="status-actions">
          <button type="button" className="btn btn-primary" onClick={reset}>
            Tentar novamente
          </button>
          <Link href={ROUTES.home} className="btn btn-secondary btn-link-plain">
            Página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}
