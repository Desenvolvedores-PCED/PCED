/**
 * Fluxogramas da Área de Regulação: um por módulo, ligações válidas e navegação nos dois
 * sentidos entre o fluxograma e o "Fluxo de Atividades & Decisões".
 */

import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, vi } from "vitest";

import { MODULES, RegulatoryExplorer } from "@/components/regulatory/RegulatoryExplorer";
import { FLOWCHARTS, type FlowNode, isDecision } from "@/domain/regulatory/flowcharts";

/** Todos os nós de um fluxograma (inclusive os das saídas das decisões). */
function nodesOf(moduleId: string): FlowNode[] {
  return FLOWCHARTS[moduleId]!.lanes.flatMap((lane) =>
    lane.items.flatMap((item) =>
      isDecision(item) ? [item.decision, ...item.branches.flatMap((branch) => branch.items)] : [item],
    ),
  );
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

test("cada um dos 8 módulos tem um fluxograma com ligações válidas", () => {
  const ids = new Set(MODULES.map((mod) => mod.id));
  expect(MODULES).toHaveLength(8);

  for (const mod of MODULES) {
    const nodes = nodesOf(mod.id);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      if (node.step !== undefined) expect(node.step).toBeLessThan(mod.flowNodes.length);
      if (node.goto !== undefined) expect(ids.has(node.goto)).toBe(true);
    }
    // Todo item do módulo aparece no fluxograma (o "Ver no fluxograma" sempre encontra um nó)
    const covered = new Set(nodes.map((node) => node.step));
    mod.flowNodes.forEach((_, step) => expect(covered.has(step)).toBe(true));
  }
});

test("tocar num nó destaca o item correspondente do módulo", () => {
  render(<RegulatoryExplorer />);

  fireEvent.click(
    screen.getAllByRole("button", { name: /Qualificação técnica, jurídica e econômico-financeira/ })[0]!,
  );

  const item = document.getElementById("etapa-licitacao-opc-3")!;
  expect(item.className).toContain("is-highlighted");
  expect(item.scrollIntoView).toHaveBeenCalled();
});

test("o item do módulo leva de volta aos nós do fluxograma", () => {
  render(<RegulatoryExplorer />);
  const item = document.getElementById("etapa-licitacao-opc-5")!;

  fireEvent.click(within(item).getByRole("button", { name: /Ver no fluxograma/ }));

  const nodes = document.querySelectorAll('#fluxograma-modulo [data-flow-step="4"]');
  expect(nodes.length).toBeGreaterThan(0);
  nodes.forEach((node) => expect(node.getAttribute("aria-pressed")).toBe("true"));
});

test("nó de outro módulo abre aquele módulo", () => {
  render(<RegulatoryExplorer />);

  fireEvent.click(screen.getAllByRole("button", { name: /Celebração do Contrato/ })[0]!);

  expect(screen.getByRole("heading", { name: "2. Celebração e Assinatura do Contrato" })).not.toBeNull();
  expect(screen.getByText("Da homologação à assinatura do contrato")).not.toBeNull();
});
