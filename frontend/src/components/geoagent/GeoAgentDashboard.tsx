"use client";

/**
 * Painel do Agente Geológico de ML (aba Screening da plataforma).
 *
 * O agente é um modelo de machine learning em Python (scikit-learn) que roda no Django
 * (backend/apps/geoagent). Aqui ficam o caso escolhido, os dados editáveis, a tecnologia em
 * foco e o desenho: o painel busca os intervalos e o resumo do modelo ao montar e pede uma
 * análise a cada mudança dos dados (com uma pequena espera entre as teclas e cancelando o
 * pedido anterior). Tudo acontece depois da montagem, então o servidor do Next só manda o
 * aviso de carregamento.
 */

import { useEffect, useMemo, useState } from "react";

import { geoAgentClient } from "@/domain/geoagent/client";
import { type Interval, fieldInputs, knownCount, ruleInputs } from "@/domain/geoagent/dataset";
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
import type { TechnologyId } from "@/domain/geoagent/technologies";
import type {
  Analysis,
  GeoAgentMeta,
  InputEstimate,
  ModelSummary,
  TechnologyInfo,
  ValidationReport,
} from "@/domain/geoagent/types";
import { ApiError } from "@/lib/api/ApiClient";
import type { Field } from "@/types/api";
import { useSessionUser } from "@/hooks/useSessionUser";
import { usePlatform } from "@/components/platform/PlatformContext";
import { CloseButton, Modal } from "@/components/modals/Modal";
import { trackActivity } from "@/services/activityTracker";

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
/** Espera depois da última tecla antes de pedir uma nova análise (ms). */
const ANALYSIS_DEBOUNCE_MS = 250;

const pct = (p: number) => `${Math.round(p * 100)}%`;
const num = (n: number, digits = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: digits });

const errorMessage = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);
const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

interface CaseOption {
  id: string;
  label: string;
  inputs: GeoInputs;
  interval?: Interval;
  /** Nome e origem dos dados, usados no relatório. */
  reportTitle: string;
  source: string;
}

function buildCases(
  fields: Field[],
  intervals: readonly Interval[],
): {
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
      options: intervals.filter((i) => i.planilha).map(fromInterval),
    },
    {
      label: "Intervalos com dados parciais",
      options: intervals.filter((i) => !i.planilha && knownCount(i.entradas) >= 2).map(fromInterval),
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
  const technologies: TechnologyInfo[] = analysis.tecnologias.map((t) => t.tech);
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
              {technologies.map((t) => (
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
                {technologies.map((t) => {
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

function ModelQuality({ model }: { model: ModelSummary }) {
  return (
    <div className="geo-scroll">
      <table className="geo-table">
        <thead>
          <tr>
            <th scope="col">Propriedade</th>
            <th scope="col">Explicada por</th>
            <th scope="col">Algoritmo</th>
            <th scope="col">Intervalos</th>
            <th scope="col">Erro típico</th>
            <th scope="col">Q² fora da amostra</th>
          </tr>
        </thead>
        <tbody>
          {model.numericas.map((node) => {
            const err = node.log
              ? `× ${num(10 ** node.erroTipico)}`
              : `± ${num(node.erroTipico)} ${node.unit}`;
            const rival = node.algoritmo === "gp" ? node.candidatos.bayes : node.candidatos.gp;
            return (
              <tr key={node.key}>
                <th scope="row">{node.label}</th>
                <td>{node.explicadaPor.length ? node.explicadaPor.join(", ") : "—"}</td>
                <td>
                  {node.algoritmoNome}
                  {rival !== undefined && <small>outro candidato: Q² {num(rival, 2)}</small>}
                </td>
                <td>{node.n}</td>
                <td>{err.trim()}</td>
                <td>{node.q2 === null ? "—" : num(node.q2, 2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ValidationPanel({ scenarios }: { scenarios: GeoAgentMeta["cenariosValidacao"] }) {
  const [scenario, setScenario] = useState(scenarios[0]?.id ?? "");
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    setRunning(true);
    setError(null);
    // No servidor: treina o agente de novo para cada intervalo deixado de fora (alguns segundos)
    geoAgentClient
      .validate(scenario)
      .then(setReport)
      .catch((err: unknown) => setError(errorMessage(err, "Não foi possível rodar a validação.")))
      .finally(() => setRunning(false));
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
          {scenarios.map((s) => (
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
        {error && <p className="geo-empty">{error}</p>}
        {report && (
          <>
            <p className="geo-note">
              Cenário: {report.label}. Cada intervalo completo foi previsto por um agente treinado sem ele.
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
                  {report.linhas.map((r) => (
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

function RulesReference({ meta }: { meta: GeoAgentMeta }) {
  return (
    <details className="geo-details">
      <summary>Regras de geologia da planilha e notas de auditoria</summary>
      <div className="geo-scroll">
        <table className="geo-table geo-table-rules">
          <thead>
            <tr>
              <th scope="col">Parâmetro</th>
              {meta.tecnologias.map((t) => (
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
                {meta.tecnologias.map((t) => (
                  <td key={t.id}>{t.criterios[param] ?? "—"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="geo-subtitle">Pontos para revisar na planilha</h4>
      <ul className="geo-audit">
        {meta.notasAuditoria.map((n) => (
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
  meta: GeoAgentMeta;
  analysis: Analysis;
  option: CaseOption | undefined;
  edited: boolean;
}

function ReportButton({ meta, analysis, option, edited }: ReportButtonProps) {
  const [status, setStatus] = useState<"idle" | "busy" | "done" | "error">("idle");
  const title = option?.reportTitle ?? "Reservatório";

  const generate = () => {
    setStatus("busy");
    // Deixa o navegador pintar o "gerando" antes de montar o PDF
    window.setTimeout(() => {
      try {
        const bytes = buildGeoReport({
          analysis,
          meta,
          caseLabel: edited ? `${title} (simulação)` : title,
          caseSource: option?.source ?? "Dados informados no painel",
          edited,
        });
        downloadFile(bytes, reportFileName(title), "application/pdf");
        trackActivity("relatorio-agente");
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
  const user = useSessionUser();
  const { openAuth } = usePlatform();
  const [showRegistrationInfo, setShowRegistrationInfo] = useState(false);
  const [meta, setMeta] = useState<GeoAgentMeta | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const cases = useMemo(() => buildCases(fields, meta?.intervalos ?? []), [fields, meta]);

  // Os dados do caso inicial só existem depois que os intervalos chegam da API
  const [caseId, setCaseId] = useState(DEFAULT_CASE);
  const [inputs, setInputs] = useState<GeoInputs | null>(null);
  const [texts, setTexts] = useState<Partial<Record<NumericKey, string>>>({});
  const [focus, setFocus] = useState<TechnologyId | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = cases.byId.get(caseId);
  const excludeId = selected?.interval?.id;

  const selectCase = (id: string) => {
    const option = cases.byId.get(id);
    if (!option) return;
    // Antes de abrir o cadastro, explica por que a ferramenta avançada solicita identificação.
    // O acervo público e os casos existentes continuam disponíveis sem cadastro.
    if (id === HYPOTHETICAL && !user) {
      setShowRegistrationInfo(true);
      return;
    }
    setCaseId(id);
    setInputs(option.inputs);
    setTexts(textsOf(option.inputs));
    setFocus(null);
  };

  // Intervalos, regras e resumo do modelo (uma vez)
  useEffect(() => {
    const controller = new AbortController();
    geoAgentClient
      .metadata(controller.signal)
      .then((data) => {
        setMeta(data);
        const loaded = buildCases(fields, data.intervalos);
        const initial = loaded.byId.get(DEFAULT_CASE) ?? loaded.groups[0]!.options[0]!;
        setCaseId(initial.id);
        setInputs(initial.inputs);
        setTexts(textsOf(initial.inputs));
      })
      .catch((err: unknown) => {
        if (!isAbort(err)) setMetaError(errorMessage(err, "Não foi possível carregar o agente."));
      });
    return () => controller.abort();
    // Os campos só entram na lista de casos; a carga não depende deles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nova análise a cada mudança dos dados (espera a digitação parar e cancela o pedido anterior)
  useEffect(() => {
    if (!inputs) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setBusy(true);
      geoAgentClient
        .analyze(inputs, excludeId, controller.signal)
        .then((result) => {
          setAnalysis(result);
          setAnalysisError(null);
        })
        .catch((err: unknown) => {
          if (!isAbort(err)) setAnalysisError(errorMessage(err, "Não foi possível analisar o reservatório."));
        })
        .finally(() => {
          if (!controller.signal.aborted) setBusy(false);
        });
    }, ANALYSIS_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [inputs, excludeId]);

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

  const edited = selected && inputs ? JSON.stringify(selected.inputs) !== JSON.stringify(inputs) : false;
  const focused = analysis
    ? (analysis.tecnologias.find((t) => t.tech.id === focus) ?? analysis.ranking[0]!)
    : null;

  return (
    <div className="geo-agent">
      <div className="geo-header">
        <span className="section-tag tag-cyan">Machine learning · Tema Geologia</span>
        <h3 className="geo-title">Agente Geológico de Screening</h3>
        <p className="geo-intro">
          Um modelo de machine learning em Python (scikit-learn) aprendeu como as propriedades dos
          reservatórios do Recôncavo se relacionam a partir dos {meta?.modelo.intervalosTreino ?? "120"}{" "}
          intervalos da planilha do método. Quando falta um dado, ele simula milhares de reservatórios
          coerentes com o que se sabe e passa cada um pelas mesmas regras Go/No-Go de geologia da planilha. O
          resultado é a chance de cada tecnologia passar, e não um descarte por falta de dado.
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
            inputs={inputs ?? {}}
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
          {metaError || analysisError ? (
            <p className="geo-empty" role="alert">
              {metaError ?? analysisError}
            </p>
          ) : null}
          {analysis ? (
            <>
              {busy && <p className="geo-note">Recalculando…</p>}
              <Kpis analysis={analysis} />
              <ul className="geo-reading" aria-live="polite">
                {analysis.leitura.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          ) : (
            !metaError && <p className="geo-empty">Carregando o agente…</p>
          )}
        </section>
      </div>

      {analysis && focused && meta && (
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
              <PorosityPermeabilityChart analysis={analysis} intervals={meta.intervalos} />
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
                Para cada propriedade o agente treinou dois candidatos (regressão linear bayesiana e processo
                gaussiano) e ficou com o que previu melhor em intervalos que ficaram de fora do treino. Q²
                mede essa previsão: perto de 1 é boa, perto de 0 o modelo só conhece a média da bacia. O erro
                típico em escala log aparece como fator (× 5 = até cinco vezes acima ou abaixo). Litologias,
                falhas e fraturas seguem a frequência observada na bacia.
              </p>
              <ModelQuality model={meta.modelo} />
            </div>
            <div className="card-glass geo-panel">
              <h4 className="geo-chart-title">Validação: o agente acerta quando falta dado?</h4>
              <p className="geo-note">
                O teste esconde dados de cada intervalo completo e compara a previsão com o resultado real da
                planilha. O erro é o de Brier (0 = perfeito). O chute é prever sempre a taxa de aprovação da
                base. Ganho positivo significa que o agente acrescenta informação.
              </p>
              <ValidationPanel scenarios={meta.cenariosValidacao} />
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

          <RulesReference meta={meta} />

          <ReportButton meta={meta} analysis={analysis} option={selected} edited={edited} />
        </>
      )}

      <Modal
        open={showRegistrationInfo}
        onClose={() => setShowRegistrationInfo(false)}
        labelledBy="geo-registration-info-title"
      >
        <div className="modal-container modal-container-narrow">
          <div className="modal-header">
            <h3 id="geo-registration-info-title">Personalize sua análise geológica</h3>
            <CloseButton onClick={() => setShowRegistrationInfo(false)} />
          </div>
          <div className="modal-body">
            <p className="auth-intro">
              O Agente Geológico permite testar um reservatório hipotético, informar propriedades próprias e
              gerar uma análise individual. Para liberar essa etapa, precisamos identificar seu perfil
              acadêmico ou profissional.
            </p>
            <ul className="geo-reading">
              <li>Os casos e resultados públicos continuam disponíveis sem cadastro.</li>
              <li>O cadastro identifica sua vinculação institucional e o contexto de uso da ferramenta.</li>
              <li>
                Após preencher seus dados, você poderá voltar à análise e experimentar valores próprios.
              </li>
            </ul>
            <div className="geo-report-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowRegistrationInfo(false)}
              >
                Continuar explorando
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setShowRegistrationInfo(false);
                  window.setTimeout(() => openAuth("criar"), 0);
                }}
              >
                Ir para o cadastro
              </button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
