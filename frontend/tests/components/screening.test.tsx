/**
 * Simulador de screening (interface): ranking, eliminação Go/No-Go com o motivo, filtro de
 * maturidade, pesos e escape dos textos da API.
 */

import { fireEvent, render, screen } from "@testing-library/react";

import { ScreeningSimulator } from "@/components/screening/ScreeningSimulator";
import type { ScreeningParameter } from "@/types/api";

import { XSS, flat, makeField, makeTechnology } from "../support/fixtures";

const parameters: ScreeningParameter[] = [
  {
    id: "profundidade",
    nome: "Profundidade",
    tema: "geologiaSelo",
    tipo: "gng",
    unidade: "m",
    origem: "anpData.profundidadeMediaM",
    sentido: "",
    descricao: "",
  },
];

const technologies = [
  makeTechnology({
    id: "ccs",
    nome: "CCS",
    criteriosBase: flat(90),
    maturidade: { nivel: "madura" },
    // Exige pelo menos 800 m (CO2 supercrítico)
    regras: [{ parametro: "profundidade", aprova: { min: 800 }, fonte: "ref1" }],
  }),
  makeTechnology({
    id: "h2",
    nome: `Hidrogênio ${XSS}`,
    criteriosBase: flat(80),
    maturidade: { nivel: "piloto" },
  }),
];

const fields = [
  makeField({ id: "miranga", nome: "Miranga", anpData: { profundidadeMediaM: 1500 } }),
  makeField({ id: "raso", nome: "Raso", anpData: { profundidadeMediaM: 400 } }),
];

function renderSimulator() {
  return render(
    <ScreeningSimulator
      technologies={technologies}
      fields={fields}
      parameters={parameters}
      references={[{ id: "ref1", citacao: "Autor (2022)", url: "" }]}
    />,
  );
}

const titles = (container: HTMLElement) =>
  [...container.querySelectorAll(".screening-card-title")].map((el) => el.textContent);

describe("<ScreeningSimulator>", () => {
  it("ranqueia as tecnologias no campo inicial (Miranga)", () => {
    const { container } = renderSimulator();
    expect(titles(container)).toEqual(["CCS", `Hidrogênio ${XSS}`]);
    expect(container.querySelector(".screening-card.is-eliminated")).toBeNull();
    expect(screen.getByText("Autor (2022)")).toBeTruthy();
  });

  it("elimina a tecnologia que não atende a regra Go/No-Go e mostra o motivo", () => {
    const { container } = renderSimulator();
    fireEvent.change(screen.getByLabelText(/Campo Avaliado/), { target: { value: "raso" } });

    const eliminated = container.querySelector(".screening-card.is-eliminated");
    expect(eliminated?.querySelector(".screening-card-title")?.textContent).toBe("CCS");
    expect(eliminated?.querySelector(".screening-elimination")?.textContent).toContain("Profundidade");
    // As eliminadas vão para o fim do ranking
    expect(titles(container)).toEqual([`Hidrogênio ${XSS}`, "CCS"]);
  });

  it("filtro de maturidade deixa só as comprovadas ou maduras", () => {
    const { container } = renderSimulator();
    fireEvent.click(screen.getByLabelText(/Somente tecnologias comprovadas/));
    expect(titles(container)).toEqual(["CCS"]);
  });

  it("o peso muda o rótulo do slider", () => {
    renderSimulator();
    fireEvent.change(screen.getByLabelText("Geologia & Selo:"), { target: { value: "10" } });
    expect(screen.getByText("10%")).toBeTruthy();
  });

  it("aplica cor e nota por variável CSS (sem style inline no HTML) e escapa os textos", () => {
    const { container } = renderSimulator();
    const card = container.querySelector<HTMLElement>(".screening-card")!;
    expect(card.style.getPropertyValue("--tech-color")).toBe("#10b981");
    expect(card.style.getPropertyValue("--score")).toMatch(/%$/);
    expect(container.querySelector("img")).toBeNull();
  });
});
