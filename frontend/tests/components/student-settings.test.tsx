/**
 * Configurações da Área do aluno: edição do perfil, troca de senha e atualização da sessão.
 *
 * O servidor é simulado com um fetch falso: cada teste escolhe o que a API responde para as
 * rotas /api/conta/ e as chamadas ficam registradas para conferir o que foi enviado.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { PlatformProvider } from "@/components/platform/PlatformContext";
import { StudentSettings } from "@/components/student/StudentSettings";
import { type Account } from "@/services/AccountService";
import { stopProgressSync } from "@/services/ProgressSync";
import { sessionUserStore } from "@/services/SessionUserStore";

const ACCOUNT: Account = {
  nome: "Ana Teste",
  email: "ana@exemplo.com",
  perfil: "Estudante",
  categoria: "estudante",
  tipoConta: "individual",
  instituicao: "SENAI CIMATEC",
  cargo: "Bolsista",
  areaAtuacao: "Reservatórios",
  curso: "Engenharia de Petróleo",
  nivelFormacao: "graduacao",
  pais: "Brasil",
  estado: "BA",
};

const PROGRESS = {
  completedModules: [],
  accessDays: [],
  activities: [],
  profile: { bio: "", interests: "", link: "" },
};

interface Call {
  url: string;
  init: RequestInit;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Instala o fetch falso. O `handler` decide as respostas específicas do teste (POSTs);
 * as rotas de sessão, CSRF e progresso ganham respostas padrão.
 */
function stubFetch(handler: (call: Call) => Response | Promise<Response> | undefined = () => undefined) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = { url, init: init ?? {} };
      calls.push(call);
      const custom = await handler(call);
      if (custom) return custom;
      if (url === "/api/conta/csrf/") return json({ csrfToken: "token-de-teste" });
      if (url === "/api/conta/") return json({ conta: ACCOUNT });
      if (url === "/api/conta/progresso/") return json({ progresso: PROGRESS });
      throw new TypeError(`fetch inesperado: ${url}`);
    }),
  );
  return calls;
}

function renderSettings() {
  return render(
    <PlatformProvider origin="pced">
      <StudentSettings
        user={{ nome: "Ana Teste", perfil: "Estudante", email: "ana@exemplo.com" }}
        profile={{ bio: "", interests: "", link: "" }}
      />
    </PlatformProvider>,
  );
}

/** Painel das configurações: o modal de login também fica no DOM (fechado), com rótulos iguais. */
function panel(): HTMLElement {
  const element = document.querySelector<HTMLElement>(".student-settings");
  if (!element) throw new Error("Painel de configurações não renderizado.");
  return element;
}

/** Preenche um campo do painel pelo rótulo. */
function fill(label: RegExp | string, value: string) {
  fireEvent.change(within(panel()).getByLabelText(label), { target: { value } });
}

afterEach(() => {
  stopProgressSync();
  sessionUserStore().signOut();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("carrega os dados completos da conta no formulário", async () => {
  stubFetch();
  renderSettings();

  const view = within(panel());
  const nome = await view.findByLabelText(/^Nome:/);
  expect((nome as HTMLInputElement).value).toBe("Ana Teste");
  expect((view.getByLabelText(/Instituição/) as HTMLInputElement).value).toBe("SENAI CIMATEC");
  expect((view.getByLabelText(/Cargo/) as HTMLInputElement).value).toBe("Bolsista");
  expect((view.getByLabelText(/Nível de formação/) as HTMLSelectElement).value).toBe("graduacao");
  expect((view.getByLabelText(/E-mail/) as HTMLInputElement).value).toBe("ana@exemplo.com");
  expect((view.getByLabelText(/E-mail/) as HTMLInputElement).readOnly).toBe(true);
});

test("salva o perfil e atualiza a sessão sem pedir novo login", async () => {
  const updated = { ...ACCOUNT, nome: "Ana Editada", estado: "PE" };
  const calls = stubFetch((call) =>
    call.url === "/api/conta/perfil/" ? json({ conta: updated }) : undefined,
  );
  renderSettings();

  await within(panel()).findByLabelText(/^Nome:/);
  fill(/^Nome:/, "Ana Editada");
  fill(/^Estado:/, "PE");
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

  expect(await screen.findByText("Dados atualizados.")).not.toBeNull();
  const post = calls.find((call) => call.url === "/api/conta/perfil/");
  expect(post).toBeDefined();
  expect(JSON.parse(String(post!.init.body))).toMatchObject({ nome: "Ana Editada", estado: "PE" });
  expect(sessionUserStore().current?.nome).toBe("Ana Editada");
});

test("mostra o erro da API e mantém os dados digitados", async () => {
  stubFetch((call) =>
    call.url === "/api/conta/perfil/"
      ? json({ error: "O nome precisa ter pelo menos 3 caracteres.", errors: { nome: ["curto"] } }, 400)
      : undefined,
  );
  renderSettings();

  await within(panel()).findByLabelText(/^Nome:/);
  fill(/^Nome:/, "A");
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

  const alert = await within(panel()).findByRole("alert");
  expect(alert.textContent).toContain("O nome precisa ter pelo menos 3 caracteres.");
  expect((screen.getByLabelText(/^Nome:/) as HTMLInputElement).value).toBe("A");
});

test("troca a senha e pede novo login, enviando a senha atual e a confirmação", async () => {
  const calls = stubFetch((call) => (call.url === "/api/conta/senha/" ? json({ ok: true }) : undefined));
  renderSettings();

  await within(panel()).findByLabelText(/^Nome:/);
  fill("Senha atual:", "trilha-reconcavo-2026");
  fill("Nova senha:", "trilha-nova-reconcavo-2027");
  fill("Confirmar nova senha:", "trilha-nova-reconcavo-2027");
  fireEvent.click(screen.getByRole("button", { name: "Alterar senha" }));

  // A sessão local é limpa e o modal de login abre sozinho, com a senha nova a ser usada
  await waitFor(() => expect(document.querySelector("dialog[open]")).not.toBeNull());
  expect(screen.getByText("Entre com o e-mail e a senha da sua conta na plataforma.")).not.toBeNull();
  expect(sessionUserStore().current).toBeNull();
  const post = calls.find((call) => call.url === "/api/conta/senha/");
  expect(JSON.parse(String(post!.init.body))).toEqual({
    senha_atual: "trilha-reconcavo-2026",
    nova_senha: "trilha-nova-reconcavo-2027",
    nova_senha_confirmacao: "trilha-nova-reconcavo-2027",
  });
});

test("avisa quando a confirmação da senha não confere sem chamar a API", async () => {
  const calls = stubFetch();
  renderSettings();

  await within(panel()).findByLabelText(/^Nome:/);
  fill("Senha atual:", "trilha-reconcavo-2026");
  fill("Nova senha:", "trilha-nova-reconcavo-2027");
  fill("Confirmar nova senha:", "outra-senha-qualquer-1");
  fireEvent.click(screen.getByRole("button", { name: "Alterar senha" }));

  const alert = await within(panel()).findByRole("alert");
  expect(alert.textContent).toContain("As senhas não conferem.");
  expect(calls.some((call) => call.url === "/api/conta/senha/")).toBe(false);
  expect(document.querySelector("dialog[open]")).toBeNull();
});

test("desabilita o botão enquanto salva", async () => {
  let finish: (response: Response) => void = () => {};
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  stubFetch((call) => (call.url === "/api/conta/perfil/" ? pending : undefined));
  renderSettings();

  await within(panel()).findByLabelText(/^Nome:/);
  fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

  const saving = await screen.findByRole("button", { name: "Salvando..." });
  expect((saving as HTMLButtonElement).disabled).toBe(true);

  finish(json({ conta: ACCOUNT }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Salvar alterações" })).not.toBeNull());
});
