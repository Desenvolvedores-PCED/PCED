/**
 * Mapa interativo: filtros, camadas, seleção pela lista e pelo marcador (teclado), gaveta do
 * campo e escape dos dados da API.
 */

import { fireEvent, render, screen, within } from "@testing-library/react";

import { MapExplorer } from "@/components/map/MapExplorer";
import { PlatformProvider } from "@/components/platform/PlatformContext";

import { XSS, makeField } from "../support/fixtures";

const fields = [
  makeField({ id: "quiambina", nome: "Campo de Quiambina", rvDisponivel: true }),
  makeField({ id: "mamoeiro", nome: `Mamoeiro ${XSS}`, tipo: "gas", metodoElevacao: "GasStation" }),
];

function renderMap() {
  return render(
    <PlatformProvider origin="pced" legal={null}>
      <MapExplorer fields={fields} />
    </PlatformProvider>,
  );
}

describe("<MapExplorer>", () => {
  it("filtra por tipo: contador e marcadores apagados", () => {
    const { container } = renderMap();
    expect(screen.getByText("2 ativos")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Gás Natural/ }));
    expect(screen.getByText("1 de 2 campos")).toBeTruthy();
    expect(container.querySelectorAll(".map-pin-item.is-dimmed")).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Gás Natural/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("liga e desliga camadas", () => {
    const { container } = renderMap();
    fireEvent.click(screen.getByRole("button", { name: "Falhas Geológicas" }));
    expect(container.querySelectorAll(".gis-layer.hidden")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Falhas Geológicas" }));
    expect(container.querySelectorAll(".gis-layer.hidden")).toHaveLength(0);
  });

  it("abre a gaveta pelo marcador (Enter) com o link do simulador", () => {
    renderMap();
    fireEvent.keyDown(screen.getByRole("button", { name: "Abrir detalhes de Campo de Quiambina" }), {
      key: "Enter",
    });
    const drawer = screen.getByRole("dialog", { name: "Campo de Quiambina" });
    expect(
      within(drawer)
        .getByRole("link", { name: /Simulador 3D/ })
        .getAttribute("href"),
    ).toBe("/simulador?campo=quiambina");
  });

  it("nome do campo com HTML aparece como texto", () => {
    const { container } = renderMap();
    fireEvent.click(screen.getAllByText(`Mamoeiro ${XSS}`)[0]!.closest("button")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByRole("dialog", { name: `Mamoeiro ${XSS}` })).toBeTruthy();
  });
});
