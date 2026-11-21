"use client";

/**
 * Esqueleto da gaveta lateral de detalhes do mapa: fundo escuro, cabeçalho com selo, título,
 * subtítulo e botão de fechar, e o corpo rolável. Quem usa só preenche o conteúdo (gaveta de um
 * campo do acervo, de um poço ou de um campo da ANP). Todo texto entra pelo React (escapado).
 */

import type { ReactNode } from "react";

import { CloseButton, Modal } from "@/components/modals/Modal";

interface DetailDrawerProps {
  open: boolean;
  onClose: () => void;
  /** id do título (nome acessível da gaveta). */
  titleId: string;
  badge: string;
  /** Classe de cor do selo (ex.: "badge-oil"). */
  badgeClass?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  closeLabel: string;
  /** Muda a cada item aberto: o corpo volta com a rolagem no topo. */
  bodyKey?: string;
  children: ReactNode;
}

export function DetailDrawer({
  open,
  onClose,
  titleId,
  badge,
  badgeClass = "badge-oil",
  title,
  subtitle,
  closeLabel,
  bodyKey,
  children,
}: DetailDrawerProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      overlayClass="field-drawer-overlay"
      openClass="open"
      labelledBy={titleId}
    >
      <div className="field-drawer">
        <div className="field-drawer-header">
          <div>
            <span className={`badge ${badgeClass} drawer-head-badge`}>{badge}</span>
            <h3 id={titleId} className="drawer-field-title">
              {title}
            </h3>
            {subtitle && <p className="drawer-field-subtitle">{subtitle}</p>}
          </div>
          <CloseButton onClick={onClose} label={closeLabel} />
        </div>
        <div key={bodyKey} className="field-drawer-body">
          {children}
        </div>
      </div>
    </Modal>
  );
}

/** Caixa de destaque da grade (valor grande e rótulo). */
export function StatBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-box">
      <div className="stat-val">{value}</div>
      <div className="stat-lbl">{label}</div>
    </div>
  );
}
