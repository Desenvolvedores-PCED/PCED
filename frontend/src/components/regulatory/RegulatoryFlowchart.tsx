"use client";

/**
 * Fluxograma do módulo regulatório selecionado, entre o "Ciclo de Vida de E&P" e o painel
 * do módulo. Segue as sínteses visuais das etapas da regulação (dados em
 * src/domain/regulatory/flowcharts.ts).
 *
 * Ligações nos dois sentidos com o "Fluxo de Atividades & Decisões":
 * - tocar num nó do fluxograma rola até o item correspondente e o destaca;
 * - o item, por sua vez, tem "Ver no fluxograma", que rola de volta e destaca os nós.
 * Nós marcados com outro módulo levam a ele (porta de entrada da etapa seguinte).
 */

import {
  ACTOR_LABELS,
  FLOWCHARTS,
  type FlowActor,
  type FlowItem,
  type FlowNode,
  isDecision,
} from "@/domain/regulatory/flowcharts";

export const FLOWCHART_ID = "fluxograma-modulo";

const LEGEND: FlowActor[] = ["anp", "operator", "gov", "milestone", "decision"];

interface RegulatoryFlowchartProps {
  moduleId: string;
  moduleNumber: number;
  /** Item do módulo destacado (vindo de um clique no fluxograma ou na lista). */
  highlightedStep: number | null;
  /** Números dos módulos, para rotular os nós que levam a outro módulo. */
  moduleNumbers: Record<string, number>;
  onSelectStep: (step: number) => void;
  onGotoModule: (moduleId: string) => void;
}

export function RegulatoryFlowchart({
  moduleId,
  moduleNumber,
  highlightedStep,
  moduleNumbers,
  onSelectStep,
  onGotoModule,
}: RegulatoryFlowchartProps) {
  const chart = FLOWCHARTS[moduleId];
  if (!chart) return null;

  function renderNode(node: FlowNode, key: string, decision = false) {
    const linked = node.step !== undefined || node.goto !== undefined;
    const highlighted = node.step !== undefined && node.step === highlightedStep;
    // Decisão: formato de losango, na cor de quem decide (amarelo, ou ANP/operador)
    const className = [
      "regflow-node",
      `regflow-${node.actor}`,
      decision ? "regflow-shape-decision" : "",
      highlighted ? "is-highlighted" : "",
      linked ? "is-linked" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const content = (
      <>
        <span className="regflow-node-label">{node.label}</span>
        {node.detail && <span className="regflow-node-detail">{node.detail}</span>}
        {node.goto !== undefined && (
          <span className="regflow-node-goto">Ir para o módulo {moduleNumbers[node.goto]} →</span>
        )}
      </>
    );

    if (!linked) {
      return (
        <div key={key} className={className}>
          {content}
        </div>
      );
    }

    const action =
      node.goto !== undefined
        ? `Abrir o módulo ${moduleNumbers[node.goto]}`
        : `Ver a etapa ${(node.step ?? 0) + 1} no Fluxo de Atividades & Decisões`;
    return (
      <button
        key={key}
        type="button"
        className={className}
        data-flow-step={node.step}
        title={action}
        aria-pressed={node.step !== undefined ? highlighted : undefined}
        onClick={() => {
          if (node.goto !== undefined) onGotoModule(node.goto);
          else if (node.step !== undefined) onSelectStep(node.step);
        }}
      >
        {content}
        {node.step !== undefined && <span className="regflow-node-step">Etapa {node.step + 1}</span>}
      </button>
    );
  }

  function renderItem(item: FlowItem, key: string) {
    if (!isDecision(item)) {
      return (
        <li key={key} className="regflow-item">
          {renderNode(item, key)}
        </li>
      );
    }
    return (
      <li key={key} className="regflow-item regflow-item-decision">
        {renderNode(item.decision, `${key}-d`, true)}
        <div className="regflow-branches">
          {item.branches.map((branch, b) => (
            <div key={branch.label} className="regflow-branch">
              <span className="regflow-branch-label">{branch.label}</span>
              <ol className="regflow-branch-track">
                {branch.items.map((node, n) => (
                  <li key={`${key}-${b}-${n}`} className="regflow-item">
                    {renderNode(node, `${key}-${b}-${n}`)}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </li>
    );
  }

  return (
    <section id={FLOWCHART_ID} className="regflow" aria-labelledby="regflow-title">
      <header className="regflow-head">
        <div>
          <span className="section-tag tag-cyan">Fluxograma · Módulo {moduleNumber} de 8</span>
          <h3 id="regflow-title" className="regflow-title">
            {chart.title}
          </h3>
          <p className="regflow-caption">
            Toque em uma etapa para ver a explicação correspondente no módulo abaixo.
          </p>
        </div>
        <ul className="regflow-legend" aria-label="Legenda">
          {LEGEND.map((actor) => (
            <li key={actor}>
              <span className={`regflow-legend-swatch regflow-${actor}`} aria-hidden="true" />
              {ACTOR_LABELS[actor]}
            </li>
          ))}
        </ul>
      </header>

      {chart.lanes.map((lane, l) => (
        <div key={lane.title} className="regflow-lane">
          <h4 className="regflow-lane-title">{lane.title}</h4>
          {lane.caption && <p className="regflow-lane-caption">{lane.caption}</p>}
          <ol className="regflow-track">{lane.items.map((item, i) => renderItem(item, `${l}-${i}`))}</ol>
          {lane.note && <p className="regflow-lane-note">{lane.note}</p>}
        </div>
      ))}

      <p className="regflow-source">
        <strong>Fonte:</strong> {chart.source}
      </p>
    </section>
  );
}
