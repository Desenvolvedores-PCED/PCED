/**
 * Painel do Agente Geológico (interface): carga pela API, leitura do agente, escolha do caso,
 * edição de dados, gráficos, validação, erros da API e escape dos nomes de campo.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { GeoAgentDashboard } from "@/components/geoagent/GeoAgentDashboard";
import { PlatformProvider } from "@/components/platform/PlatformContext";

import { XSS, makeField } from "../support/fixtures";
import { mockGeoAgentApi } from "../support/geoagent";

afterEach(() => vi.unstubAllGlobals());

/** Renderiza e espera a primeira análise chegar. */
async function renderLoaded(fields = [] as Parameters<typeof GeoAgentDashboard>[0]["fields"]) {
  const fetchMock = mockGeoAgentApi();
  render(
    <PlatformProvider origin="pced">
      <GeoAgentDashboard fields={fields} />
    </PlatformProvider>,
  );
  await screen.findByText("Mais indicada");
  return fetchMock;
}

describe("GeoAgentDashboard", () => {
  it("carrega o agente pela API e mostra a leitura, os indicadores e os gráficos", async () => {
    const fetchMock = await renderLoaded();
    expect(screen.getByRole("heading", { name: "Agente Geológico de Screening" })).toBeTruthy();
    expect(screen.getByText(/dados geológicos/)).toBeTruthy();
    expect(screen.getByRole("list", { name: "Probabilidade por tecnologia" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Mapa de calor dos parâmetros por tecnologia" })).toBeTruthy();
    expect(screen.getByText(/scikit-learn/)).toBeTruthy();

    // O caso inicial (Sori, linha 84) vai para a análise sem ele mesmo entre os análogos
    const analysisCall = fetchMock.mock.calls.find(([url]) => url.endsWith("/analise/"))!;
    expect(JSON.parse(String(analysisCall[1]!.body)).excluirId).toBe("r84");
  });

  it("com um intervalo completo, o resultado é exato", async () => {
    await renderLoaded();
    const select = screen.getByLabelText("Caso") as HTMLSelectElement;
    const complete = within(select)
      .getAllByRole("option")
      .find((o) => o.textContent?.includes("(13/13)"))!;
    fireEvent.change(select, { target: { value: (complete as HTMLOptionElement).value } });
    expect(await screen.findByText("resultado exato")).toBeTruthy();
    expect(screen.getByText(/O resultado é o mesmo da planilha/)).toBeTruthy();
  });

  it("editar um dado pede nova análise e oferece restaurar o caso", async () => {
    const fetchMock = await renderLoaded();
    const calls = () => fetchMock.mock.calls.filter(([url]) => url.endsWith("/analise/")).length;
    const before = calls();
    const depth = screen.getByLabelText("Profundidade (m)");
    fireEvent.change(depth, { target: { value: "300" } });
    expect(screen.getByRole("button", { name: "Restaurar dados do caso" })).toBeTruthy();
    await vi.waitFor(() => expect(calls()).toBe(before + 1));
    fireEvent.change(depth, { target: { value: "abc" } });
    expect(screen.getByText(/use número ou faixa/)).toBeTruthy();
  });

  it("lista os campos da plataforma sem interpretar HTML do nome", async () => {
    await renderLoaded([makeField({ id: "x", nome: XSS })]);
    const option = screen.getByRole("option", { name: XSS });
    expect(option.textContent).toBe(XSS);
    expect(document.querySelector("img[src='x']")).toBeNull();
  });

  it("o foco muda a tecnologia dos gráficos de sensibilidade e distribuição", async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole("radio", { name: "CAES" }));
    expect(screen.getByRole("radio", { name: "CAES" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Distribuição da nota de CAES nos cenários")).toBeTruthy();
  });

  it("mostra o algoritmo escolhido para cada propriedade e roda a validação no servidor", async () => {
    await renderLoaded();
    expect(screen.getAllByText(/Regressão linear bayesiana|Processo gaussiano/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Rodar validação" }));
    expect(await screen.findByText(/Cada intervalo completo foi previsto/)).toBeTruthy();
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

    await renderLoaded();
    fireEvent.click(screen.getByRole("button", { name: "Gerar relatório em PDF" }));

    expect(await screen.findByText("Relatório baixado.", {}, { timeout: 5000 })).toBeTruthy();
    expect(created[0]!.type).toBe("application/pdf");
    expect(click).toHaveBeenCalledTimes(1);
    click.mockRestore();
  });

  it("mostra os pareceres por tecnologia", async () => {
    await renderLoaded();
    expect(screen.getByRole("heading", { name: "Pareceres por tecnologia" })).toBeTruthy();
    expect(screen.getAllByText(/Desfavorável \(0%\)/).length).toBeGreaterThan(0);
  });

  it("mostra a mensagem da API quando a análise falha", async () => {
    mockGeoAgentApi({ analysisStatus: 429 });
    render(
      <PlatformProvider origin="pced">
        <GeoAgentDashboard fields={[]} />
      </PlatformProvider>,
    );
    expect((await screen.findByRole("alert")).textContent).toContain("limite");
  });
});
