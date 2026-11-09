/**
 * Área do aluno: pede cadastro sem sessão e, com sessão, mostra perfil e progresso reais.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { PlatformProvider } from "@/components/platform/PlatformContext";
import { StudentDashboard } from "@/components/student/StudentDashboard";
import { sessionUserStore } from "@/services/SessionUserStore";
import type { ThematicModule } from "@/types/api";

const MODULES: ThematicModule[] = [
  { id: "mod-a", titulo: "Módulo A", icone: "", resumo: "Resumo A", topicos: [] },
  { id: "mod-b", titulo: "Módulo B", icone: "", resumo: "Resumo B", topicos: [] },
];

// Sem servidor: a conferência da conta falha e a sessão local é mantida
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Promise.reject(new TypeError("offline"))),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderDashboard(modules: ThematicModule[] | null = MODULES) {
  return render(
    <PlatformProvider origin="pced">
      <StudentDashboard modules={modules} />
    </PlatformProvider>,
  );
}

test("sem cadastro, convida a se cadastrar", () => {
  renderDashboard();

  expect(screen.getByRole("button", { name: "Criar conta" })).not.toBeNull();
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("com cadastro, registra o progresso marcado nos módulos", () => {
  sessionUserStore().signIn({ nome: "Teste Aluno Painel", perfil: "Estudante" });
  renderDashboard();

  expect(screen.getByText("Teste Aluno Painel")).not.toBeNull();
  expect(screen.getByText(/de 2 módulos estudados/)).not.toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Módulos" }));
  fireEvent.click(screen.getAllByRole("checkbox", { name: "Estudado" })[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Visão geral" }));

  expect(screen.getByText(/de 2 módulos estudados/).textContent).toBe("1 de 2 módulos estudados");
  expect(screen.getByText(/dia de acesso registrado/).textContent).toBe("1 dia de acesso registrado");
});

test("o menu lateral leva às configurações e permite sair", async () => {
  sessionUserStore().signIn({ nome: "Teste Aluno Config", perfil: "Docente" });
  renderDashboard();

  fireEvent.click(screen.getByRole("button", { name: "Configurações" }));
  expect(screen.getByRole("heading", { name: "Perfil complementar (opcional)" })).not.toBeNull();

  fireEvent.click(screen.getAllByRole("button", { name: /Sair/ })[0]!);
  expect(await screen.findByRole("button", { name: "Criar conta" })).not.toBeNull();
});
