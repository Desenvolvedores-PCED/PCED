"use client";

/**
 * Painel do Agente Geológico de ML (aba Screening da plataforma).
 *
 * O cálculo é todo do domínio (src/domain/geoagent): aqui ficam o caso escolhido, os dados
 * editáveis, a tecnologia em foco e o desenho. A análise roda no navegador e só depois da
 * montagem: os números saem de simulação (com semente fixa), e calcular só no cliente evita
 * qualquer diferença de arredondamento entre o servidor e o navegador.
 */

import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";

import { INTERVALS, type Interval, fieldInputs, knownCount, ruleInputs } from "@/domain/geoagent/dataset";
import {
  type Analysis,
  GeoAgent,
  type InputEstimate,
  type ValidationRow,
  VALIDATION_SCENARIOS,
  crossValidate,
} from "@/domain/geoagent/GeoAgent";
import {
  CATEGORICAL_KEYS,
  type CategoricalKey,
  type GeoInputs,
  INPUT_BY_KEY,
  INPUTS,
  NUMERIC_KEYS,
  type NumericKey,
  PARAMETER_IDS,
  PARAMETER_LABELS,
  categoryLabel,
  numericInputText,
  parseNumericInput,
} from "@/domain/geoagent/parameters";
import { buildGeoReport, reportFileName } from "@/domain/geoagent/GeoReport";
import { opinions } from "@/domain/geoagent/opinions";
import { AUDIT_NOTES, TECHNOLOGIES, type TechnologyId } from "@/domain/geoagent/technologies";
import type { Field } from "@/types/api";

import {
  ParameterHeatmap,
  PorosityPermeabilityChart,
  ProbabilityChart,
  ScoreHistogram,
  ScoreRangeChart,
  SensitivityChart,
  shortInput,
} from "./charts";

const TOTAL_INPUTS = NUMERIC_KEYS.length + CATEGORICAL_KEYS.length;
/** Caso inicial: intervalo de Sori com dados parciais (mostra bem a estimativa). */
const DEFAULT_CASE = "int:r84";
const HYPOTHETICAL = "hipotetico";

const pct = (p: number) => `${Math.round(p * 100)}%`;
const num = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });

/** Renderiza só no navegador (o servidor devolve o aviso de carregamento). */
const useIsClient = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

interface CaseOption {
  id: string;
  label: string;
  inputs: GeoInputs;
  interval?: Interval;
  /** Nome e origem dos dados, usados no relatório. */
  reportTitle: string;
  source: string;
}

function buildCases(fields: Field[]): {
  groups: { label: string; options: CaseOption[] }[];
  byId: Map<string, CaseOption>;
} {
  const intervalLabel = (i: Interval) =>
    `${i.campo} · ${i.intervalo ? `${i.intervalo} m` : (i.poco ?? `linha ${i.linha}`)} (${knownCount(i.entradas)}/${TOTAL_INPUTS})`;
  const fromInterval = (i: Interval): CaseOption => ({
    id: `int:${i.id}`,
    label: intervalLabel(i),
    inputs: ruleInputs(i.entradas),
    interval: i,
    reportTitle: `${i.campo}${i.intervalo ? ` · ${i.intervalo} m` : ""}`,
    source: `Intervalo da planilha aplicacao_ut.xlsx (linha ${i.linha})`,
  });
  const groups = [
    {
      label: "Intervalos completos da planilha (dados ANP)",
      options: INTERVALS.filter((i) => i.planilha).map(fromInterval),
    },
    {
      label: "Intervalos com dados parciais",
      options: INTERVALS.filter((i) => !i.planilha && knownCount(i.entradas) >= 2).map(fromInterval),
    },
    {
      label: "Campos da plataforma (valores ilustrativos)",
      options: fields.map((f) => ({
        id: `campo:${f.id}`,
        label: f.nome,
        inputs: fieldInputs(f),
        reportTitle: f.nome,
        source: "Campo da plataforma PCED (propriedades de reservatório ilustrativas)",
      })),
    },
    {
      label: "Outro",
      options: [
        {
          id: HYPOTHETICAL,
          label: "Reservatório hipotético (preencha os dados)",
          inputs: {},
          reportTitle: "Reservatório hipotético",
          source: "Dados informados no painel",
        },
      ],
    },
  ];
  const byId = new Map(groups.flatMap((g) => g.options).map((o) => [o.id, o]));
  return { groups, byId };
}

const textsOf = (inputs: GeoInputs): Partial<Record<NumericKey, string>> =>
  Object.fromEntries(NUMERIC_KEYS.map((k) => [k, numericInputText(inputs[k])]));

/* ------------------------------------------------------------------------------------ */

function EstimateHint({ estimate }: { estimate: InputEstimate | undefined }) {
  if (!estimate) return null;
  if (estimate.fonte === "medido") return <span className="geo-source geo-source-medido">medido</span>;
  if (estimate.fonte === "faixa") return <span className="geo-source geo-source-faixa">faixa informada</span>;
  const unit = INPUT_BY_KEY[estimate.key].unit ?? "";
  const text =
    estimate.p10 !== undefined
      ? `estimado: ${num(estimate.p10, estimate.p10 < 1 ? 3 : 1)} a ${num(estimate.p90!, estimate.p90! < 1 ? 3 : 1)} ${unit}`
      : `estimado: ${(estimate.categorias ?? [])
          .slice(0, 2)
          .map((c) => `${categoryLabel(c.valor).toLowerCase()} ${pct(c.p)}`)
          .join(", ")}`;
  return <span className="geo-source geo-source-estimado">{text.trim()}</span>;
}

interface InputsPanelProps {
  inputs: GeoInputs;
  texts: Partial<Record<NumericKey, string>>;
  analysis: Analysis | null;
  onNumeric: (key: NumericKey, text: string) => void;
  onCategorical: (key: CategoricalKey, value: string) => void;
}

function InputsPanel({ inputs, texts, analysis, onNumeric, onCategorical }: InputsPanelProps) {
  return (
    <div className="geo-inputs">
      {INPUTS.map((def) => {
        const id = `geo-input-${def.key}`;
        const estimate = analysis?.estimativas.find((e) => e.key === def.key);
        const isNumeric = (NUMERIC_KEYS as readonly string[]).includes(def.key);
        const text = isNumeric ? (texts[def.key as NumericKey] ?? "") : "";
        const invalid = isNumeric && text.trim() !== "" && parseNumericInput(text) === null;
        return (
          <div key={def.key} className="geo-input">
            <label className="form-label" htmlFor={id}>
              {def.label}
              {def.unit ? ` (${def.unit})` : ""}
            </label>
            {isNumeric ? (
              <input
                id={id}
                className={`form-control${invalid ? " is-invalid" : ""}`}
                inputMode="decimal"
                placeholder="desconhecido"
                value={text}
                aria-invalid={invalid}
                aria-describedby={`${id}-hint`}
                onChange={(e) => onNumeric(def.key as NumericKey, e.target.value)}
              />
            ) : (
              <select
                id={id}
                className="form-control"
                value={(inputs[def.key as CategoricalKey] as string | undefined) ?? ""}
                aria-describedby={`${id}-hint`}
                onChange={(e) => onCategorical(def.key as CategoricalKey, e.target.value)}
              >
                <option value="">desconhecido</option>
                {def.options?.map((o) => (
                  <option key={o} value={o}>
                    {categoryLabel(o)}
                  </option>
                ))}
              </select>
            )}
            <span id={`${id}-hint`} className="geo-input-hint">
              {invalid ? (
                <span className="geo-source geo-source-erro">use número ou faixa, ex.: 10 a 15</span>
              ) : (
                <EstimateHint estimate={estimate} />
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */

function Kpis({ analysis }: { analysis: Analysis }) {
  const best = analysis.ranking[0]!;
  const essShare = analysis.ess / analysis.cenarios;
  return (
    <div className="geo-kpis">
      <div className="geo-kpi">
        <span className="geo-kpi-label">Mais indicada</span>
        <span className="geo-kpi-value">{best.pGo >= 0.01 ? best.tech.sigla : "nenhuma"}</span>
        <span className="geo-kpi-sub">
          {best.pGo >= 0.01 ? `passa em ${pct(best.pGo)} dos cenários` : "todas descartadas"}
        </span>
      </div>
      <div className="geo-kpi">
        <span className="geo-kpi-label">Dados conhecidos</span>
        <span className="geo-kpi-value">
          {analysis.conhecidos}/{TOTAL_INPUTS}
        </span>
        <span className="geo-kpi-sub">
          {analysis.conhecidos === TOTAL_INPUTS ? "resultado exato" : "o resto é estimado"}
        </span>
      </div>
      <div className="geo-kpi">
        <span className="geo-kpi-label">Cenários coerentes</span>
        <span className="geo-kpi-value">{pct(essShare)}</span>
        <span className="geo-kpi-sub">
          {essShare < 0.05
            ? "dados fora do padrão da bacia"
            : `${Math.round(analysis.ess).toLocaleString("pt-BR")} de ${analysis.cenarios.toLocaleString("pt-BR")}`}
        </span>
      </div>
    </div>
  );
}

function AnalogsTable({ analysis }: { analysis: Analysis }) {
  const { analogs, usedKeys } = analysis.analogos;
  if (!analogs.length) {
    return <p className="geo-empty">Informe ao menos um dado numérico ou o fluido para buscar análogos.</p>;
  }
  return (
    <>
      <p className="geo-note">
        Comparados por{" "}
        {usedKeys
          .map((k) => (k === "fluido" ? "fluido" : INPUT_BY_KEY[k as NumericKey].label.toLowerCase()))
          .join(", ")}
        .
      </p>
      <div className="geo-scroll">
        <table className="geo-table">
          <thead>
            <tr>
              <th scope="col">Intervalo análogo</th>
              <th scope="col">Prof.</th>
              <th scope="col">Poros.</th>
              <th scope="col">Perm.</th>
              <th scope="col">Fluido</th>
              <th scope="col">Semelhança</th>
              {TECHNOLOGIES.map((t) => (
                <th key={t.id} scope="col">
                  {t.sigla}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {analogs.map(({ interval, similarity }) => (
              <tr key={interval.id}>
                <th scope="row">
                  {interval.campo}
                  <small>{interval.intervalo ? `${interval.intervalo} m` : interval.poco}</small>
                </th>
                <td>{shortInput(interval, "profundidadeM")}</td>
                <td>{shortInput(interval, "porosidadePct")}</td>
                <td>{shortInput(interval, "permeabilidadeMd")}</td>
                <td>{categoryLabel(interval.entradas.fluido)}</td>
                <td>{pct(similarity)}</td>
                {TECHNOLOGIES.map((t) => {
                  const out = interval.planilha?.[t.id].descartado;
                  return (
                    <td key={t.id} className={out ? "geo-out" : "geo-in"}>
                      <span aria-hidden="true">{out ? "✕" : "✓"}</span>
                      <span className="visually-hidden">{out ? "descartado" : "passa"}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ModelQuality({ agent }: { agent: GeoAgent }) {
  return (
    <div className="geo-scroll">
      <table className="geo-table">
        <thead>
          <tr>
            <th scope="col">Propriedade</th>
            <th scope="col">Explicada por</th>
            <th scope="col">Intervalos</th>
            <th scope="col">Erro típico</th>
            <th scope="col">Q² fora da amostra</th>
          </tr>
        </thead>
        <tbody>
          {agent.model.numeric.map((node) => {
            const def = INPUT_BY_KEY[node.key];
            const err = node.log
              ? `× ${num(10 ** node.model.residualSd)}`
              : `± ${num(node.model.residualSd)} ${def.unit ?? ""}`;
            return (
              <tr key={node.key}>
                <th scope="row">{def.label}</th>
                <td>
                  {node.parents.length
                    ? node.parents.map((p) => p.label).join(", ")
                    : "distribuição da bacia"}
                </td>
                <td>{node.model.n}</td>
                <td>{err}</td>
                <td>{node.cv ? num(node.cv.q2, 2) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ValidationPanel() {
  const [scenario, setScenario] = useState(VALIDATION_SCENARIOS[0]!.id);
  const [rows, setRows] = useState<{ scenario: string; rows: ValidationRow[] } | null>(null);
  const [running, setRunning] = useState(false);
  const current = VALIDATION_SCENARIOS.find((s) => s.id === scenario)!;

  const run = () => {
    setRunning(true);
    // Deixa o navegador pintar o "calculando" antes do cálculo (cerca de 1 s)
    window.setTimeout(() => {
      setRows({ scenario: current.label, rows: crossValidate(current.hide) });
      setRunning(false);
    }, 30);
  };

  return (
    <div className="geo-validation">
      <div className="geo-validation-controls">
        <label className="form-label" htmlFor="geo-validation-scenario">
          Dados escondidos de cada intervalo
        </label>
        <select
          id="geo-validation-scenario"
          className="form-control"
          value={scenario}
          onChange={(e) => setScenario(e.target.value)}
        >
          {VALIDATION_SCENARIOS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-secondary" onClick={run} disabled={running}>
          {running ? "Calculando…" : "Rodar validação"}
        </button>
      </div>
      <div aria-live="polite">
        {rows && (
          <>
            <p className="geo-note">
              Cenário: {rows.scenario}. Cada intervalo completo foi previsto por um agente treinado sem ele.
            </p>
            <div className="geo-scroll">
              <table className="geo-table">
                <thead>
                  <tr>
                    <th scope="col">Tecnologia</th>
                    <th scope="col">Passam de fato</th>
                    <th scope="col">Acerto</th>
                    <th scope="col">Erro do agente</th>
                    <th scope="col">Erro do chute</th>
                    <th scope="col">Ganho</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.rows.map((r) => (
                    <tr key={r.tech.id}>
                      <th scope="row">{r.tech.sigla}</th>
                      <td>{r.aprovados}</td>
                      <td>{pct(r.acuracia)}</td>
                      <td>{num(r.brier, 3)}</td>
                      <td>{num(r.brierBase, 3)}</td>
                      <td className={r.skill !== null && r.skill > 0 ? "geo-in" : "geo-out"}>
                        {r.skill === null ? "—" : pct(r.skill)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function RulesReference() {
  return (
    <details className="geo-details">
      <summary>Regras de geologia da planilha e notas de auditoria</summary>
      <div className="geo-scroll">
        <table className="geo-table geo-table-rules">
          <thead>
            <tr>
              <th scope="col">Parâmetro</th>
              {TECHNOLOGIES.map((t) => (
                <th key={t.id} scope="col">
                  {t.sigla}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PARAMETER_IDS.map((param) => (
              <tr key={param}>
                <th scope="row">{PARAMETER_LABELS[param]}</th>
                {TECHNOLOGIES.map((t) => (
                  <td key={t.id}>{t.regras.find((r) => r.parametro === param)?.criterio ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="geo-subtitle">Pontos para revisar na planilha</h4>
      <ul className="geo-audit">
        {AUDIT_NOTES.map((n) => (
          <li key={`${n.tecnologia}-${n.parametro}`}>
            <strong>
              {n.tecnologia} · {n.parametro}:
            </strong>{" "}
            {n.texto}
          </li>
        ))}
      </ul>
    </details>
  );
}

function OpinionsPanel({ analysis }: { analysis: Analysis }) {
  return (
    <ul className="geo-opinions">
      {opinions(analysis).map((op) => (
        <li key={op.outcome.tech.id} className="geo-opinion">
          <div className="geo-opinion-head">
            <strong>
              {op.outcome.tech.sigla} · {op.outcome.tech.nome}
            </strong>
            <span className={`geo-verdict geo-verdict-${op.veredito}`}>
              {op.rotulo} ({pct(op.outcome.pGo)})
            </span>
          </div>
          <p>{op.texto.join(" ")}</p>
        </li>
      ))}
    </ul>
  );
}

/** Baixa um arquivo gerado no navegador (link temporário para um Blob). */
function downloadFile(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface ReportButtonProps {
  agent: GeoAgent;
  analysis: Analysis;
  option: CaseOption | undefined;
  edited: boolean;
}

function ReportButton({ agent, analysis, option, edited }: ReportButtonProps) {
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");
  const title = option?.reportTitle ?? "Reservatório";

  const generate = () => {
    setStatus("busy");
    // Deixa o navegador pintar o "gerando" antes de montar o PDF
    window.setTimeout(() => {
      try {
        const bytes = buildGeoReport({
          analysis,
          agent,
          caseLabel: edited ? `${title} (simulação)` : title,
          caseSource: option?.source ?? "Dados informados no painel",
          edited,
        });
        downloadFile(bytes, reportFileName(title), "application/pdf");
        setStatus("done");
      } catch {
        setStatus("error");
      }
    }, 30);
  };

  return (
    <div className="card-glass geo-panel geo-report">
      <div>
        <h4 className="geo-chart-title">Relatório em PDF</h4>
        <p className="geo-note">
          Reúne o parecer geral, os dados do reservatório, o resultado e o parecer de cada tecnologia, os
          gráficos, os análogos, o método com a qualidade do modelo, os pontos de auditoria da planilha e as
          referências.
        </p>
      </div>
      <div className="geo-report-actions">
        <button type="button" className="btn btn-primary" onClick={generate} disabled={status === "busy"}>
          {status === "busy" ? "Gerando…" : "Gerar relatório em PDF"}
        </button>
        <span className="geo-note" aria-live="polite">
          {status === "done" && "Relatório baixado."}
          {status === "error" && "Não foi possível gerar o relatório. Tente de novo."}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------------------ */

export function GeoAgentDashboard({ fields }: { fields: Field[] }) {
  const isClient = useIsClient();
  const agent = useMemo(() => new GeoAgent(), []);
  const cases = useMemo(() => buildCases(fields), [fields]);

  const initial = cases.byId.get(DEFAULT_CASE) ?? cases.groups[0]!.options[0]!;
  const [caseId, setCaseId] = useState(initial.id);
  const [inputs, setInputs] = useState<GeoInputs>(initial.inputs);
  const [texts, setTexts] = useState(() => textsOf(initial.inputs));
  const [focus, setFocus] = useState<TechnologyId | null>(null);

  const selected = cases.byId.get(caseId);
  const deferredInputs = useDeferredValue(inputs);
  const analysis = useMemo(
    () => (isClient ? agent.analyze(deferredInputs, { excludeId: selected?.interval?.id }) : null),
    [agent, deferredInputs, isClient, selected],
  );

  const selectCase = (id: string) => {
    const option = cases.byId.get(id);
    if (!option) return;
    setCaseId(id);
    setInputs(option.inputs);
    setTexts(textsOf(option.inputs));
    setFocus(null);
  };

  const onNumeric = (key: NumericKey, text: string) => {
    setTexts((t) => ({ ...t, [key]: text }));
    const value = parseNumericInput(text);
    if (value === null) return; // texto inválido: mantém o último valor válido
    setInputs((current) => {
      const next = { ...current };
      if (value === undefined) delete next[key];
      else next[key] = value;
      return next;
    });
  };

  const onCategorical = (key: CategoricalKey, value: string) =>
    setInputs((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });

  const edited = selected ? JSON.stringify(selected.inputs) !== JSON.stringify(inputs) : false;
  const focused = analysis
    ? (analysis.tecnologias.find((t) => t.tech.id === focus) ?? analysis.ranking[0]!)
    : null;

  return (
    <div className="geo-agent" id="agente-geologico">
      <div className="geo-header">
        <span className="section-tag tag-cyan">Machine learning · Tema Geologia</span>
        <h3 className="geo-title">Agente Geológico de Screening</h3>
        <p className="geo-intro">
          O agente aprendeu como as propriedades dos reservatórios do Recôncavo se relacionam a partir dos{" "}
          {agent.trainingIntervals.length} intervalos da planilha do método. Quando falta um dado, ele simula
          milhares de reservatórios coerentes com o que se sabe e passa cada um pelas mesmas regras Go/No-Go
          de geologia da planilha. O resultado é a chance de cada tecnologia passar, e não um descarte por
          falta de dado.
        </p>
      </div>

      <div className="geo-top">
        <section className="card-glass geo-panel" aria-labelledby="geo-case-title">
          <h4 id="geo-case-title" className="screening-panel-title">
            Reservatório analisado
          </h4>
          <div className="form-group">
            <label className="form-label" htmlFor="geo-case">
              Caso
            </label>
            <select
              id="geo-case"
              className="form-control"
              value={caseId}
              onChange={(e) => selectCase(e.target.value)}
            >
              {cases.groups.map((g) =>
                g.options.length ? (
                  <optgroup key={g.label} label={g.label}>
                    {g.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
          </div>
          <p className="geo-note">
            Edite qualquer dado para simular. Deixe vazio o que não se sabe. Faixas como &quot;10 a 15&quot;
            também valem.
            {edited && (
              <>
                {" "}
                <button type="button" className="btn-link-plain geo-reset" onClick={() => selectCase(caseId)}>
                  Restaurar dados do caso
                </button>
              </>
            )}
          </p>
          <InputsPanel
            inputs={inputs}
            texts={texts}
            analysis={analysis}
            onNumeric={onNumeric}
            onCategorical={onCategorical}
          />
        </section>

        <section className="card-glass geo-panel" aria-labelledby="geo-reading-title">
          <h4 id="geo-reading-title" className="screening-panel-title">
            Leitura do agente
          </h4>
          {analysis ? (
            <>
              <Kpis analysis={analysis} />
              <ul className="geo-reading" aria-live="polite">
                {analysis.leitura.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="geo-empty">Carregando o agente…</p>
          )}
        </section>
      </div>

      {analysis && focused && (
        <>
          <div className="geo-grid-2">
            <div className="card-glass geo-panel">
              <ProbabilityChart analysis={analysis} />
            </div>
            <div className="card-glass geo-panel">
              <ScoreRangeChart analysis={analysis} />
            </div>
          </div>

          <div className="card-glass geo-panel">
            <ParameterHeatmap analysis={analysis} />
          </div>

          <div className="card-glass geo-panel">
            <div className="geo-focus" role="radiogroup" aria-label="Tecnologia em foco">
              <span className="geo-focus-label">Tecnologia em foco:</span>
              {analysis.ranking.map((t) => (
                <button
                  key={t.tech.id}
                  type="button"
                  role="radio"
                  aria-checked={t.tech.id === focused.tech.id}
                  className={`geo-chip${t.tech.id === focused.tech.id ? " is-active" : ""}`}
                  onClick={() => setFocus(t.tech.id)}
                >
                  {t.tech.sigla}
                </button>
              ))}
            </div>
            <p className="geo-note">
              {focused.tech.nome} · estágio: {focused.tech.maturidade}.
              {focused.deterministico &&
                ` Todos os dados que esta tecnologia usa são conhecidos: nota exata ${num(focused.deterministico.total)} de 12${focused.deterministico.descartado ? ", descartada" : ""}.`}
            </p>
            <div className="geo-grid-2">
              <SensitivityChart outcome={focused} />
              <ScoreHistogram outcome={focused} />
            </div>
          </div>

          <div className="geo-grid-2">
            <div className="card-glass geo-panel">
              <PorosityPermeabilityChart
                analysis={analysis}
                model={agent.model}
                intervals={agent.trainingIntervals}
              />
            </div>
            <div className="card-glass geo-panel">
              <h4 className="geo-chart-title">Intervalos reais mais parecidos</h4>
              <AnalogsTable analysis={analysis} />
            </div>
          </div>

          <div className="geo-grid-2">
            <div className="card-glass geo-panel">
              <h4 className="geo-chart-title">O que o agente aprendeu (e quão bem)</h4>
              <p className="geo-note">
                Q² mede a previsão em intervalos que ficaram de fora do treino: perto de 1 é boa, perto de 0 o
                modelo só conhece a média da bacia. O erro típico em escala log aparece como fator (× 5 = até
                cinco vezes acima ou abaixo). Litologias, falhas e fraturas seguem a frequência observada na
                bacia.
              </p>
              <ModelQuality agent={agent} />
            </div>
            <div className="card-glass geo-panel">
              <h4 className="geo-chart-title">Validação: o agente acerta quando falta dado?</h4>
              <p className="geo-note">
                O teste esconde dados de cada intervalo completo e compara a previsão com o resultado real da
                planilha. O erro é o de Brier (0 = perfeito). O chute é prever sempre a taxa de aprovação da
                base. Ganho positivo significa que o agente acrescenta informação.
              </p>
              <ValidationPanel />
            </div>
          </div>

          <div className="card-glass geo-panel">
            <h4 className="geo-chart-title">Pareceres por tecnologia</h4>
            <p className="geo-note">
              Veredito pela chance de passar no Go/No-Go de geologia: favorável a partir de 80%, com ressalvas
              de 50% a 80%, inconclusivo de 10% a 50% e desfavorável abaixo de 10%.
            </p>
            <OpinionsPanel analysis={analysis} />
          </div>

          <RulesReference />

          <ReportButton agent={agent} analysis={analysis} option={selected} edited={edited} />
        </>
      )}
    </div>
  );
}
