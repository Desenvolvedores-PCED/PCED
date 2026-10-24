/**
 * Simulador RV (interface): ativo inicial, troca de ativo, HUD, cenários e o laço de
 * animação parado ao desmontar. O jsdom não tem canvas: o contexto 2D vira um objeto inerte.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

import { PlatformProvider } from "@/components/platform/PlatformContext";
import { DigitalTwinSimulator } from "@/components/simulator/DigitalTwinSimulator";

/** Contexto 2D que aceita qualquer chamada e não desenha nada. */
const inertContext = new Proxy(
  {},
  {
    get: (_target, prop) => (prop === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : () => {}),
    set: () => true,
  },
);

const cancelFrame = vi.fn();

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    inertContext as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn(() => 1),
  );
  vi.stubGlobal("cancelAnimationFrame", cancelFrame);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderSimulator(initialAsset: "quiambina" | "mamoeiro") {
  return render(
    <PlatformProvider origin="rv">
      <DigitalTwinSimulator initialAsset={initialAsset} />
    </PlatformProvider>,
  );
}

const hud = (container: HTMLElement) =>
  [...container.querySelectorAll(".hud-metric-val")].map((el) => el.textContent);

describe("<DigitalTwinSimulator>", () => {
  it("abre no ativo pedido; a carta dinamométrica só aparece no bombeio", () => {
    const { container } = renderSimulator("mamoeiro");
    expect(screen.getByText("Fazenda Mamoeiro — Estação de Gás Natural")).toBeTruthy();
    expect(hud(container)[0]).toBe("1150 PSI");
    expect(
      screen
        .getByText(/Carta Dinamométrica/)
        .closest(".card-control-section")
        ?.hasAttribute("hidden"),
    ).toBe(true);

    fireEvent.change(screen.getByLabelText("Campo base simulado"), { target: { value: "quiambina" } });
    expect(screen.getByText("Quiambina — Bombeio Mecânico C-456D")).toBeTruthy();
    expect(hud(container)[0]).toMatch(/lbs$/);
    expect(
      screen
        .getByText(/Carta Dinamométrica/)
        .closest(".card-control-section")
        ?.hasAttribute("hidden"),
    ).toBe(false);
  });

  it("cenário de falha e velocidade mudam o HUD", () => {
    const { container } = renderSimulator("quiambina");
    fireEvent.click(screen.getByRole("button", { name: "Cenário: Haste Partida" }));
    expect(hud(container)).toEqual(["2200 lbs", "0 bbl/d", "24 kW", "0%"]);
    expect(screen.getByRole("button", { name: "Cenário: Haste Partida" }).getAttribute("aria-pressed")).toBe(
      "true",
    );

    fireEvent.change(screen.getByLabelText("Velocidade de Bombeio (SPM):"), { target: { value: "12" } });
    expect(screen.getByText("12.0 SPM")).toBeTruthy();
  });

  it("para o laço de animação ao desmontar", () => {
    const { unmount } = renderSimulator("quiambina");
    expect(requestAnimationFrame).toHaveBeenCalled();
    unmount();
    expect(cancelFrame).toHaveBeenCalled();
  });
});
