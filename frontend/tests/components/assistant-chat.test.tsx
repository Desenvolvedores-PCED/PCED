/**
 * Chat da IA: modo de demonstração, resposta degradada com os trechos da base (SSE),
 * resposta normal com citações e escape do texto vindo do servidor.
 */

import { act, render, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, vi } from "vitest";

import { type AssistantChatHandle, AssistantChat } from "@/components/assistant/AssistantChat";
import type { AssistantEvent } from "@/types/api";

import { XSS } from "../support/fixtures";

/** Resposta SSE com os eventos dados. */
function sse(events: AssistantEvent[]): Response {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function mockServer(events: AssistantEvent[], config = { iaAtiva: false, turnstileSiteKey: "" }) {
  const fetchMock = vi.fn(async (url: string) =>
    url.endsWith("/config/") ? Response.json(config) : sse(events),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

const source = {
  n: 1,
  titulo: "Campo de Quiambina",
  tipo: "campo",
  url: "/plataforma#mapa-bacia",
  trecho: "BSW 74%",
};

async function ask(question: string) {
  const chat = createRef<AssistantChatHandle>();
  const view = render(<AssistantChat ref={chat} />);
  await act(async () => chat.current?.ask(question));
  return view;
}

describe("<AssistantChat>", () => {
  it("modo degradado: aviso de demonstração e trechos da base", async () => {
    mockServer([
      { type: "sources", sources: [source] },
      { type: "degraded", message: "A IA não está ativa." },
    ]);
    const { container } = await ask("Qual o BSW?");

    await waitFor(() => expect(screen.getByText("A IA não está ativa.")).toBeTruthy());
    expect(screen.getByText(/Modo de demonstração/)).toBeTruthy();
    expect(screen.getByText("Trechos da base:")).toBeTruthy();
    expect(screen.getByText("BSW 74%")).toBeTruthy();
    expect(container.querySelector("#aiChatDrawer")?.className).toContain("open");
  });

  it("resposta em streaming com citação e HTML escapado", async () => {
    mockServer(
      [
        { type: "sources", sources: [source] },
        { type: "delta", text: "O BSW é **74%** [1]. " },
        { type: "delta", text: XSS },
        { type: "done" },
      ],
      { iaAtiva: true, turnstileSiteKey: "" },
    );
    const { container } = await ask("Qual o BSW?");

    await waitFor(() => expect(screen.getByText("Fontes:")).toBeTruthy());
    const bubble = container.querySelectorAll(".ai-msg-bot")[1]!;
    expect(bubble.querySelector("strong")?.textContent).toBe("74%");
    expect(bubble.querySelector("a.ai-cite")?.getAttribute("href")).toBe("/plataforma#mapa-bacia");
    expect(bubble.querySelector("img")).toBeNull();
    expect(bubble.textContent).toContain(XSS);
    expect(screen.queryByText(/Modo de demonstração/)).toBeNull();
  });

  it("erro do servidor aparece como aviso de erro", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/config/")
          ? Response.json({ iaAtiva: true, turnstileSiteKey: "" })
          : Response.json({ error: "Limite de perguntas atingido." }, { status: 429 }),
      ),
    );
    const { container } = await ask("Oi");
    await waitFor(() => expect(screen.getByText("Limite de perguntas atingido.")).toBeTruthy());
    expect(container.querySelector(".ai-msg-error")).not.toBeNull();
  });
});
