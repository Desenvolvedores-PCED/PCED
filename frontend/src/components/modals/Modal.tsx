"use client";

/**
 * Base dos modais e da gaveta do campo, sobre o elemento nativo <dialog>.
 *
 * Aberto com showModal(), o navegador cuida do que antes era feito à mão: leva o foco para
 * dentro, deixa o resto da página inerte (teclado e leitor de tela), fecha com Escape e
 * devolve o foco a quem abriu. Aqui só se trata o clique no fundo escuro, que também fecha.
 *
 * Controlado: quem usa decide `open` e recebe `onClose` (Escape, fundo ou botão de fechar).
 */

import { type ReactNode, useEffect, useRef } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Classe do overlay (".modal-overlay" nos modais, ".field-drawer-overlay" na gaveta). */
  overlayClass?: string;
  /** Classe que deixa o overlay visível ("active" nos modais, "open" na gaveta). */
  openClass?: string;
  /** id do título do modal (nome acessível do diálogo). */
  labelledBy: string;
  children: ReactNode;
}

export function Modal({
  open,
  onClose,
  overlayClass = "modal-overlay",
  openClass = "active",
  labelledBy,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Campo marcado com data-autofocus recebe o foco (ex.: primeiro campo de um formulário)
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`${overlayClass}${open ? ` ${openClass}` : ""}`}
      aria-labelledby={labelledBy}
      // Escape: o React decide fechar (o estado continua sendo a fonte da verdade)
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Clique no fundo escuro (o próprio <dialog>, fora do painel) fecha
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {children}
    </dialog>
  );
}

/** Botão "×" do cabeçalho dos modais. */
export function CloseButton({ onClick, label = "Fechar" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="modal-close-btn" aria-label={label} onClick={onClick}>
      <span aria-hidden="true">&times;</span>
    </button>
  );
}
