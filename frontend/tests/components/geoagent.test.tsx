/**
 * Painel do Agente Geológico (interface): leitura do agente, escolha do caso, edição de
 * dados, gráficos e escape dos nomes de campo vindos da API.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { vi } from "vitest";

import { GeoAgentDashboard } from "@/components/geoagent/GeoAgentDashboard";

import { XSS, makeField } from "../support/fixtures";

describe("GeoAgentDashboard", () => {
  it("mostra a leitura, os indicadores e os gráficos do caso inicial", () => {
    render(<GeoAgentDashboard fields={[]} />);
    expect(screen.getByRole("heading", { name: "Agente Geológico de Screening" })).toBeTruthy();
    expect(screen.getByText("Mais indicada")).toBeTruthy();
    expect(screen.getByText(/dados geológicos/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "Probabilidade por tecnologia" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Mapa de calor dos parâmetros por tecnologia" })).toBeTruthy();
  });

  it("com um intervalo completo, o resultado é exato", () => {
    render(<GeoAgentDashboard fields={[]} />);
    const select = screen.getByLabelText("Caso") as HTMLSelectElement;
    const complete = within(select)
      .getAllByRole("option")
      .find((o) => o.textContent?.includes("(13/13)"))!;
    fireEvent.change(select, { target: { value: (complete as HTMLOptionElement).value } });
    expect(screen.getByText("resultado exato")).toBeTruthy();
    expect(screen.getByText(/O resultado é o mesmo da planilha/)).toBeTruthy();
  });

  it("editar um dado recalcula e oferece restaurar o caso", () => {
    render(<GeoAgentDashboard fields={[]} />);
    const depth = screen.getByLabelText("Profundidade (m)");
    fireEvent.change(depth, { target: { value: "300" } });
    expect(screen.getByRole("button", { name: "Restaurar dados do caso" })).toBeTruthy();
    fireEvent.change(depth, { target: { value: "abc" } });
    expect(screen.getByText(/use número ou faixa/)).toBeTruthy();
  });

  it("lista os campos da plataforma sem interpretar HTML do nome", () => {
    render(<GeoAgentDashboard fields={[makeField({ id: "x", nome: XSS })]} />);
    const option = screen.getByRole("option", { name: XSS });
    expect(option.textContent).toBe(XSS);
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("o foco muda a tecnologia dos gráficos de sensibilidade e distribuição", () => {
    render(<GeoAgentDashboard fields={[]} />);
    fireEvent.click(screen.getByRole("radio", { name: "CAES" }));
    expect(screen.getByRole("radio", { name: "CAES" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Distribuição da nota de CAES nos cenários")).toBeTruthy();
  });

  it("gera e baixa o relatório em PDF", async () => {
    const created: Blob[] = [];
    const createObjectURL = vi.fn((blob: Blob) => {
      created.push(blob);
      return "blob:relatorio";
    });
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<GeoAgentDashboard fields={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Gerar relatório em PDF" }));

    expect(await screen.findByText("Relatório baixado.", {}, { timeout: 5000 })).toBeTruthy();
    expect(created[0]!.type).toBe("application/pdf");
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it("mostra os pareceres por tecnologia", () => {
    render(<GeoAgentDashboard fields={[]} />);
    expect(screen.getByRole("heading", { name: "Pareceres por tecnologia" })).toBeTruthy();
    expect(screen.getAllByText(/Desfavorável \(0%\)/).length).toBeGreaterThan(0);
  });
});
