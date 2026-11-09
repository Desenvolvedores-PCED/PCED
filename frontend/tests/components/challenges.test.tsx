/**
 * Desafios: painel da página inicial (mais recentes, situação e total), fórum das empresas
 * (lista, login, publicação só para contas institucionais) e participação num desafio.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { ChallengeBoard } from "@/components/challenges/ChallengeBoard";
import { ChallengeDetail } from "@/components/challenges/ChallengeDetail";
import { ChallengesPanel } from "@/components/landing/ChallengesPanel";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import type { ChallengeDetail as Detail, ChallengeSummary } from "@/services/ChallengeService";
import { sessionUserStore } from "@/services/SessionUserStore";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const OPEN: ChallengeSummary = {
  id: 3,
  tipo: "desafio",
  tipoLabel: "Desafio",
  titulo: "Reduzir falhas de haste",
  resumo: "Propostas para reduzir falhas de haste em poços maduros.",
  organizacao: "Operadora Exemplo",
  status: "publicado",
  publicadoEm: "2026-11-01T12:00:00Z",
  criadoEm: "2026-11-01T12:00:00Z",
  prazoEntrega: "2026-12-15",
  encerrado: false,
  formaEnvio: "plataforma",
  formaEnvioLabel: "Pela plataforma (link da resolução)",
  participantes: 4,
};
const CLOSED: ChallengeSummary = {
  ...OPEN,
  id: 2,
  titulo: "Desafio de gás lift",
  encerrado: true,
  participantes: 1,
};

const ACCOUNT = {
  nome: "Ana",
  email: "ana@x.com",
  perfil: "",
  categoria: "",
  tipoConta: "individual",
  instituicao: "UFBA",
};

function detail(extra: Partial<Detail> = {}): Detail {
  return {
    ...OPEN,
    descricao: "Descrição completa do desafio.",
    contatoEnvio: "",
    instrucoesEnvio: "Envie um PDF.",
    etapas: [{ id: 1, titulo: "Inscrição", descricao: "", prazo: "2026-11-20", encerrada: false }],
    ehAutor: false,
    participando: false,
    minhaResolucao: null,
    listaParticipantes: [],
    ...extra,
  };
}

function mockApi(routes: { list?: object; detail?: Detail; conta?: object | null }) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${input}`);
      if (input.endsWith("/api/conta/csrf/")) return json({ csrfToken: "t" });
      if (input.endsWith("/participar/")) return json({ participando: true });
      if (input.endsWith("/api/conta/")) return json({ conta: routes.conta ?? null });
      if (/\/api\/desafios\/\d+\/$/.test(input) && routes.detail) return json({ publicacao: routes.detail });
      if (input.includes("/api/desafios/") && routes.list) return json(routes.list);
      return json({}, 404);
    }),
  );
  return calls;
}

const LIST = {
  publicacoes: [OPEN, CLOSED],
  pagina: 1,
  paginas: 1,
  totalDesafios: 2,
  podePublicar: false,
  formasEnvio: [],
  minhas: [],
  participando: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  sessionUserStore().signOut();
});

const withPlatform = (node: React.ReactNode) =>
  render(<PlatformProvider origin="pced">{node}</PlatformProvider>);

describe("<ChallengesPanel>", () => {
  test("mostra o total lançado, os abertos e sinaliza os encerrados", () => {
    render(<ChallengesPanel panel={{ total: 2, abertos: 1, recentes: [OPEN, CLOSED] }} />);

    expect(screen.getByText("Desafios lançados").nextSibling?.textContent).toBe("2");
    expect(screen.getByText("Abertos agora").nextSibling?.textContent).toBe("1");
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Reduzir falhas de haste", "Desafio de gás lift"]);
    expect(screen.getByText("Encerrado")).toBeTruthy();
    expect(screen.getByText("Aberto")).toBeTruthy();
    expect(screen.getByText("4 participantes")).toBeTruthy();
  });

  test("tem estado vazio e aviso de indisponibilidade", () => {
    const { rerender } = render(<ChallengesPanel panel={{ total: 0, abertos: 0, recentes: [] }} />);
    expect(screen.getByText(/Nenhum desafio lançado ainda/)).toBeTruthy();

    rerender(<ChallengesPanel panel={null} />);
    expect(screen.getByText(/indisponível no momento/)).toBeTruthy();
  });
});

describe("<ChallengeBoard>", () => {
  test("lista as publicações e pede login para participar", async () => {
    mockApi({ list: LIST });
    withPlatform(<ChallengeBoard />);

    expect(await screen.findByText("Reduzir falhas de haste")).toBeTruthy();
    expect(screen.getByText(/desafios já lançados/).textContent).toContain("2");
    expect(screen.getByRole("button", { name: "Entrar para participar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Nova publicação" })).toBeNull();
  });

  test("conta institucional vê o botão de nova publicação", async () => {
    mockApi({ list: { ...LIST, podePublicar: true }, conta: { ...ACCOUNT, tipoConta: "institucional" } });
    sessionUserStore().signIn({ nome: "Carla", perfil: "Empresa" });
    withPlatform(<ChallengeBoard />);

    fireEvent.click(await screen.findByRole("button", { name: "Nova publicação" }));
    expect(screen.getByLabelText("Data de entrega:")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Publicação \(aviso/));
    expect(screen.queryByLabelText("Data de entrega:")).toBeNull();
  });
});

describe("<ChallengeDetail>", () => {
  test("mostra etapas e confirma a participação", async () => {
    const calls = mockApi({ detail: detail(), conta: ACCOUNT });
    sessionUserStore().signIn({ nome: "Ana", perfil: "Estudante" });
    withPlatform(<ChallengeDetail id={3} />);

    expect(await screen.findByText("Inscrição")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar participação" }));
    expect(await screen.findByText("Participação confirmada!")).toBeTruthy();
    expect(calls).toContain("POST /api/desafios/3/participar/");
  });

  test("participante envia a resolução pela plataforma", async () => {
    mockApi({ detail: detail({ participando: true }), conta: ACCOUNT });
    sessionUserStore().signIn({ nome: "Ana", perfil: "Estudante" });
    withPlatform(<ChallengeDetail id={3} />);

    expect(await screen.findByLabelText(/Link da sua resolução/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Enviar resolução" })).toBeTruthy();
  });

  test("envio externo mostra o destino em vez do formulário", async () => {
    mockApi({
      detail: detail({ participando: true, formaEnvio: "email", contatoEnvio: "desafios@operadora.com" }),
      conta: ACCOUNT,
    });
    sessionUserStore().signIn({ nome: "Ana", perfil: "Estudante" });
    withPlatform(<ChallengeDetail id={3} />);

    const link = await screen.findByRole("link", { name: "desafios@operadora.com" });
    expect(link.getAttribute("href")).toBe("mailto:desafios@operadora.com");
    expect(screen.queryByLabelText(/Link da sua resolução/)).toBeNull();
  });

  test("desafio encerrado não aceita participação", async () => {
    mockApi({ detail: detail({ encerrado: true }) });
    withPlatform(<ChallengeDetail id={3} />);

    expect(await screen.findByText(/não recebe mais participações/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Entrar para participar" })).toBeNull();
  });
});
