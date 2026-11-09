/**
 * Fóruns: lista os tópicos publicados, pede login para participar e mostra os envios da
 * pessoa que aguardam moderação.
 */

import { render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { ForumBoard } from "@/components/forum/ForumBoard";
import { PlatformProvider } from "@/components/platform/PlatformContext";
import { sessionUserStore } from "@/services/SessionUserStore";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const TOPIC = {
  id: 7,
  titulo: "Como ler a carta dinamométrica?",
  categoria: "simuladores",
  categoriaLabel: "Simuladores e RV",
  autor: "Ana Souza",
  criadoEm: "2026-11-08T12:00:00Z",
  status: "publicado",
  fixado: false,
  respostas: 2,
  trecho: "Alguém tem um roteiro?",
};

function mockApi(meus: unknown[] = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      if (input.includes("/api/forum/topicos/"))
        return json({
          topicos: [TOPIC],
          pagina: 1,
          paginas: 1,
          categorias: [{ id: "simuladores", label: "Simuladores e RV" }],
          meus,
        });
      if (input.endsWith("/api/conta/")) return json({ conta: null });
      return json({}, 404);
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionUserStore().signOut();
});

const renderBoard = () =>
  render(
    <PlatformProvider origin="pced">
      <ForumBoard />
    </PlatformProvider>,
  );

test("lista os tópicos publicados e pede login para participar", async () => {
  mockApi();
  renderBoard();

  expect(await screen.findByText("Como ler a carta dinamométrica?")).not.toBeNull();
  expect(screen.getByText(/Ana Souza/).textContent).toContain("2 respostas");
  expect(screen.getByRole("button", { name: "Entrar para participar" })).not.toBeNull();
});

test("mostra os envios da pessoa aguardando moderação", async () => {
  mockApi([{ ...TOPIC, id: 9, titulo: "Meu tópico novo", status: "pendente", respostas: 0 }]);
  renderBoard();

  expect(await screen.findByText("Meu tópico novo")).not.toBeNull();
  expect(screen.getByText("Aguardando moderação")).not.toBeNull();
});
