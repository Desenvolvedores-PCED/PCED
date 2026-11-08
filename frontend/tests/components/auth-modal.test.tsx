/**
 * Cadastro unificado: categorias por tipo de conta, campos condicionais e aceite do termo.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { AuthModal } from "@/components/modals/AuthModal";

const json = (body: unknown, status = 201) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderModal(onReadTerms?: () => void) {
  return render(<AuthModal open onClose={() => {}} origin="pced" onReadTerms={onReadTerms} />);
}

const categoryOptions = () =>
  Array.from((screen.getByLabelText("Tipo de perfil:") as HTMLSelectElement).options)
    .map((option) => option.value)
    .filter(Boolean);

test("separa as categorias de pessoa física e de organização", () => {
  renderModal();

  expect(categoryOptions()).toEqual(["estudante", "docente", "pesquisador", "profissional", "outro"]);
  expect(screen.queryByLabelText(/Curso ou formação/)).toBeNull();

  fireEvent.click(screen.getByLabelText("Empresa ou instituição"));

  expect(categoryOptions()).toEqual(["empresa", "orgao_publico"]);
  expect((screen.getByLabelText("Cargo do(a) representante:") as HTMLInputElement).required).toBe(true);
});

test("mostra os campos acadêmicos só para perfis acadêmicos", () => {
  renderModal();

  fireEvent.change(screen.getByLabelText("Tipo de perfil:"), { target: { value: "estudante" } });
  expect(screen.queryByLabelText(/Curso ou formação/)).not.toBeNull();

  fireEvent.change(screen.getByLabelText("Tipo de perfil:"), { target: { value: "profissional" } });
  expect(screen.queryByLabelText(/Curso ou formação/)).toBeNull();
});

test("o link do termo abre o termo de uso", () => {
  const onReadTerms = vi.fn();
  renderModal(onReadTerms);

  fireEvent.click(screen.getByRole("button", { name: /termo de uso/ }));

  expect(onReadTerms).toHaveBeenCalledOnce();
});

test("envia o cadastro com o aceite do termo", async () => {
  const fetchMock = vi.fn(async () => json({ id: 1, nome: "Ana Teste", perfil: "Pesquisador(a)" }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  renderModal();

  fireEvent.change(screen.getByLabelText("Nome completo:"), { target: { value: "Ana Teste" } });
  fireEvent.change(screen.getByLabelText("E-mail:"), { target: { value: "ana@exemplo.com" } });
  fireEvent.change(screen.getByLabelText("Tipo de perfil:"), { target: { value: "pesquisador" } });
  fireEvent.change(screen.getByLabelText(/Instituição, universidade ou empresa/), {
    target: { value: "UFBA" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));

  await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
  const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
  const body = JSON.parse(String(init.body)) as Record<string, unknown>;
  expect(body).toMatchObject({
    nome: "Ana Teste",
    categoria: "pesquisador",
    tipo_conta: "individual",
    instituicao: "UFBA",
    aceite_termos: true,
    origem: "pced",
  });
});
