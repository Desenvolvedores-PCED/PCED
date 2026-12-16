/**
 * Conta com senha: abas Entrar / Criar conta, categorias por tipo de conta, campos
 * condicionais, aceite do termo e envio com o token CSRF.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { AuthModal } from "@/components/modals/AuthModal";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const ACCOUNT = {
  nome: "Ana Teste",
  email: "ana@exemplo.com",
  perfil: "Pesquisador(a)",
  categoria: "pesquisador",
  tipoConta: "individual",
  instituicao: "SENAI",
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** fetch falso: CSRF, cadastro/entrada e progresso. */
function mockApi(loginStatus = 200) {
  const fetchMock = vi.fn(async (input: string) => {
    if (input.endsWith("/api/conta/csrf/")) return json({ csrfToken: "tok-123" });
    if (input.endsWith("/api/conta/cadastro/")) return json({ conta: ACCOUNT }, 201);
    if (input.endsWith("/api/conta/entrar/"))
      return loginStatus === 200 ? json({ conta: ACCOUNT }) : json({ failure_limit: 5 }, loginStatus);
    if (input.endsWith("/api/conta/progresso/"))
      return json({ progresso: { completedModules: [], accessDays: [], activities: [], profile: {} } });
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(window, "alert").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  return fetchMock;
}

function renderModal(mode: "entrar" | "criar" = "criar", onReadTerms?: () => void) {
  return render(
    <AuthModal open onClose={() => {}} origin="pced" initialMode={mode} onReadTerms={onReadTerms} />,
  );
}

const categoryOptions = () =>
  Array.from((screen.getByLabelText("Tipo de perfil:") as HTMLSelectElement).options)
    .map((option) => option.value)
    .filter(Boolean);

test("reúne as categorias de pessoa física e de organização em um só seletor", () => {
  renderModal();

  expect(categoryOptions()).toEqual([
    "estudante",
    "docente",
    "pesquisador",
    "profissional",
    "outro",
    "empresa",
    "orgao_publico",
  ]);

  fireEvent.change(screen.getByLabelText("Tipo de perfil:"), { target: { value: "empresa" } });

  expect(screen.queryByLabelText("Organização:")).not.toBeNull();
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
  renderModal("criar", onReadTerms);

  fireEvent.click(screen.getByRole("button", { name: /termo de uso/ }));

  expect(onReadTerms).toHaveBeenCalledOnce();
});

test("cria a conta com senha, aceite do termo e token CSRF", async () => {
  const fetchMock = mockApi();
  renderModal();

  fireEvent.change(screen.getByLabelText("Nome completo:"), { target: { value: "Ana Teste" } });
  fireEvent.change(screen.getByLabelText("E-mail:"), { target: { value: "ana@exemplo.com" } });
  fireEvent.change(screen.getByLabelText("Tipo de perfil:"), { target: { value: "pesquisador" } });
  fireEvent.change(screen.getByLabelText(/Instituição, universidade ou empresa/), {
    target: { value: "SENAI" },
  });
  fireEvent.change(screen.getByLabelText("Senha:"), { target: { value: "trilha-reconcavo-2026" } });
  fireEvent.change(screen.getByLabelText("Confirmar senha:"), { target: { value: "trilha-reconcavo-2026" } });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Concluir cadastro" }));

  await waitFor(() =>
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/api/conta/cadastro/"))).toBe(true),
  );
  const [, init] = fetchMock.mock.calls.find(([url]) =>
    String(url).endsWith("/api/conta/cadastro/"),
  ) as unknown as [string, RequestInit];
  expect((init.headers as Record<string, string>)["X-CSRFToken"]).toBe("tok-123");
  expect(JSON.parse(String(init.body))).toMatchObject({
    nome: "Ana Teste",
    categoria: "pesquisador",
    aceite_termos: true,
    senha: "trilha-reconcavo-2026",
    senha_confirmacao: "trilha-reconcavo-2026",
  });
});

test("entrar mostra aviso amigável quando há tentativas demais", async () => {
  mockApi(429);
  renderModal("entrar");

  fireEvent.change(screen.getByLabelText("E-mail:"), { target: { value: "ana@exemplo.com" } });
  fireEvent.change(screen.getByLabelText("Senha:"), { target: { value: "errada" } });
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Muitas tentativas de login. Aguarde um pouco antes de tentar novamente.",
  );
});
