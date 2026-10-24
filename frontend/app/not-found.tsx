/**
 * Página 404: endereço inexistente. Oferece os caminhos principais do site.
 */

import type { Metadata } from "next";
import Link from "next/link";

import { ROUTES } from "@/lib/routes";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="status-page">
      <div className="card-glass status-card">
        <span className="section-tag tag-amber">Erro 404</span>
        <h1 className="status-title">Página não encontrada</h1>
        <p className="status-text">O endereço pode ter mudado ou não existir mais.</p>
        <div className="status-actions">
          <Link href={ROUTES.home} className="btn btn-primary btn-link-plain">
            Página inicial
          </Link>
          <Link href={ROUTES.platform} className="btn btn-secondary btn-link-plain">
            Plataforma
          </Link>
        </div>
      </div>
    </main>
  );
}
