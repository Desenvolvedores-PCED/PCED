/**
 * Modais sobre <dialog>: abrem com showModal, fecham por Escape (evento cancel), pelo fundo
 * e pelo botão; o termo vindo da API é escapado.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";

import { LegalModal } from "@/components/modals/LegalModal";

import { XSS } from "../support/fixtures";

const instrument = {
  titulo: `Termo ${XSS}`,
  versao: "v1",
  artigos: [{ num: "Art. 1", texto: "Texto do artigo" }],
};

function dialog() {
  return document.querySelector("dialog") as HTMLDialogElement;
}

describe("<LegalModal>", () => {
  it("abre como diálogo modal com nome acessível e conteúdo escapado", () => {
    render(<LegalModal open onClose={() => {}} instrument={instrument} />);
    expect(dialog().open).toBe(true);
    expect(dialog().className).toContain("active");
    expect(screen.getByRole("dialog", { name: /Instrumento Jurídico/ })).toBeTruthy();
    expect(dialog().querySelector("img")).toBeNull();
    expect(screen.getByText(`Termo ${XSS}`)).toBeTruthy();
  });

  it("Escape, clique no fundo e os botões pedem o fechamento", () => {
    const onClose = vi.fn();
    render(<LegalModal open onClose={onClose} instrument={instrument} />);

    const cancel = new Event("cancel", { cancelable: true });
    dialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true); // quem fecha é o estado do React
    fireEvent.click(dialog());
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(screen.getByRole("button", { name: /Compreendi/ }));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("clique dentro do painel não fecha", () => {
    const onClose = vi.fn();
    render(<LegalModal open onClose={onClose} instrument={instrument} />);
    fireEvent.click(screen.getByText("Texto do artigo"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("fecha o <dialog> quando open passa a false", () => {
    const { rerender } = render(<LegalModal open onClose={() => {}} instrument={null} />);
    expect(screen.getByText(/não pôde ser carregado/)).toBeTruthy();
    rerender(<LegalModal open={false} onClose={() => {}} instrument={null} />);
    expect(dialog().open).toBe(false);
  });
});
