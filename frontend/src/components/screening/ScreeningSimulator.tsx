"use client";

/**
 * Simulador de Screening Multicritério (#screening): a parte de interface.
 *
 * O cálculo é todo do ScreeningModel (domínio, sem React): aqui só ficam o estado dos
 * controles (campo, pesos, filtro de maturidade) e o desenho do ranking, do radar e da
 * tabela de critérios. O botão de relatório usa o ReportGenerator.
 */

import { useMemo, useRef, useState } from "react";

import type { Evaluation } from "@/domain/screening/MethodEngine";
import { ReportGenerator } from "@/domain/screening/ReportGenerator";
import {
  CRITERIA,
  DEFAULT_WEIGHTS,
  type ScoredTechnology,
  ScreeningModel,
  WEIGHT_RANGE,
  type Weights,
} from "@/domain/screening/ScreeningModel";
import { useCssVars } from "@/hooks/useCssVars";
import { safeCssColor } from "@/lib/security/html";
import { trackActivity } from "@/services/activityTracker";
import type {
  CriterionKey,
  Field,
  ScreeningParameter,
  ScreeningReference,
  ScreeningTechnology,
} from "@/types/api";

import { RadarChart } from "./RadarChart";

const STATUS_LABEL: Record<string, string> = {
  aprovado: "Atende (1)",
  incerto: "Incerto (0,5)",
  reprovado: "Elimina (0)",
  sem_dado: "Sem dado (0,5)",
};

/** Selo de maturidade tecnológica (ESTMAP), com a justificativa na dica. */
function MaturityBadge({ tech }: { tech: ScreeningTechnology }) {
  const level = tech.maturidade?.nivel;
  if (!level) return null;
  return (
    <span className={`maturity-badge maturity-${level}`} title={tech.maturidade?.descricao ?? ""}>
      {ScreeningModel.maturityLabel(level)}
    </span>
  );
}

function evaluationResult(e: Evaluation) {
  return e.tipo === "gng" ? (STATUS_LABEL[e.status] ?? e.status) : `${Math.round(e.score * 100)}% do melhor`;
}

/** Tabela com cada parâmetro avaliado: valor do campo, critério, resultado e fonte. */
function EvaluationsTable({ evaluations }: { evaluations: Evaluation[] }) {
  if (!evaluations.length) return null;
  return (
    <details className="screening-criteria">
      <summary className="screening-gaps-summary">
        Critérios do método avaliados no campo ({evaluations.length})
      </summary>
      <div className="screening-criteria-scroll">
        <table className="screening-criteria-table">
          <thead>
            <tr>
              <th scope="col">Parâmetro</th>
              <th scope="col">Valor no campo</th>
              <th scope="col">Critério</th>
              <th scope="col">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {evaluations.map((e) => (
              <tr key={e.parametro} className={`criteria-${e.status}`}>
                <th scope="row" title={e.fonte ?? ""}>
                  {e.nome}
                </th>
                <td>{e.valor}</td>
                <td title={e.nota ?? ""}>
                  {e.criterio}
                  {e.incerto && (
                    <>
                      <br />
                      <small>incerto: {e.incerto}</small>
                    </>
                  )}
                </td>
                <td>{evaluationResult(e)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Cartão de uma tecnologia no ranking (cor e largura da barra via variáveis CSS). */
function TechnologyCard({ tech, rankLabel }: { tech: ScoredTechnology; rankLabel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // A cor vem da API: só passa se for uma cor CSS simples (safeCssColor)
  useCssVars(ref, {
    "--tech-color": safeCssColor(tech.cor, "var(--color-primary)"),
    "--score": `${tech.finalScore}%`,
  });
  const band = tech.eliminada ? "out" : ScreeningModel.scoreBand(tech.finalScore);

  return (
    <div ref={ref} className={`card-glass screening-card${tech.eliminada ? " is-eliminated" : ""}`}>
      <div className="screening-card-head">
        <div>
          <span className="badge badge-method screening-rank-badge">{rankLabel}</span>
          <MaturityBadge tech={tech} />
          <h4 className="screening-card-title">{tech.nome}</h4>
          <p className="screening-card-meta">
            {tech.tag} • Potencial: {tech.potencialBacia}
          </p>
        </div>
        <div className="screening-score">
          <div className={`screening-score-value score-${band}`}>
            {tech.eliminada ? "—" : `${tech.finalScore}%`}
          </div>
          <div className="screening-score-label">{tech.eliminada ? "Não atende" : "Aderência Geral"}</div>
        </div>
      </div>

      {tech.eliminada && (
        <ul className="screening-elimination">
          {tech.motivosEliminacao.map((e) => (
            <li key={e.parametro}>
              <strong>{e.nome}</strong>: {e.valor} (exige {e.criterio})
            </li>
          ))}
        </ul>
      )}

      <p className="screening-card-desc">{tech.descricao}</p>

      <div className="screening-progress">
        <div className="screening-progress-fill" />
      </div>

      <EvaluationsTable evaluations={tech.avaliacoes} />

      <details className="screening-gaps">
        <summary className="screening-gaps-summary">
          Lacunas de Dados &amp; Próximos Estudos Identificados ({tech.dataGaps.length})
        </summary>
        <ul className="screening-gaps-list">
          {tech.dataGaps.map((gap) => (
            <li key={gap}>{gap}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** Ranking: viáveis do 1º ao último, depois as eliminadas. */
function Ranking({ results }: { results: ScoredTechnology[] }) {
  if (!results.length) {
    return <p className="screening-empty">Nenhuma tecnologia passa no filtro de maturidade.</p>;
  }
  let rank = 0;
  return results.map((tech) => (
    <TechnologyCard
      key={tech.id}
      tech={tech}
      rankLabel={tech.eliminada ? "Eliminada neste campo" : ScreeningModel.rankLabel(rank++)}
    />
  ));
}

interface WeightSliderProps {
  criterion: CriterionKey;
  label: string;
  value: number;
  onChange: (value: number) => void;
}

function WeightSlider({ criterion, label, value, onChange }: WeightSliderProps) {
  const id = `weight_${criterion}`;
  return (
    <div className="slider-group">
      <div className="slider-header">
        <label htmlFor={id}>{label}:</label>
        <output htmlFor={id} className="slider-val">
          {value}%
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="custom-range"
        min={WEIGHT_RANGE.min}
        max={WEIGHT_RANGE.max}
        step={WEIGHT_RANGE.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export interface ScreeningSimulatorProps {
  technologies: ScreeningTechnology[];
  fields: Field[];
  parameters: ScreeningParameter[];
  references: ScreeningReference[];
}

export function ScreeningSimulator({
  technologies,
  fields,
  parameters,
  references,
}: ScreeningSimulatorProps) {
  const model = useMemo(
    () => new ScreeningModel({ technologies, fields, parameters, references }),
    [technologies, fields, parameters, references],
  );
  const [fieldId, setFieldId] = useState(() => model.defaultFieldId());
  const [weights, setWeights] = useState<Weights>(() => ({ ...DEFAULT_WEIGHTS }));
  const [onlyProven, setOnlyProven] = useState(false);

  const results = useMemo(
    () => model.compute(fieldId, weights, onlyProven),
    [model, fieldId, weights, onlyProven],
  );
  const field = model.field(fieldId);
  const dataSource = field?.reservatorio?.fonte;

  const openReport = () => {
    new ReportGenerator().open({ field, results, references: model.references });
    trackActivity("relatorio-screening");
  };

  return (
    <div className="screening-grid">
      {/* Ponderador de pesos */}
      <div className="card-glass">
        <h4 className="screening-panel-title">Seleção do Campo &amp; Pesos</h4>

        <div className="form-group">
          <label className="form-label" htmlFor="screeningFieldSelect">
            Reservatório / Campo Avaliado:
          </label>
          <select
            id="screeningFieldSelect"
            className="form-control"
            value={fieldId}
            onChange={(e) => setFieldId(e.target.value)}
          >
            {fields.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome} ({f.formacoes}) - {f.status}
              </option>
            ))}
          </select>
        </div>

        <label className="screening-filter">
          <input type="checkbox" checked={onlyProven} onChange={(e) => setOnlyProven(e.target.checked)} />
          <span>Somente tecnologias comprovadas ou maduras (ESTMAP)</span>
        </label>
        <p className="screening-data-source" aria-live="polite">
          {dataSource ? `Dados de reservatório: ${dataSource}` : ""}
        </p>

        <div className="screening-weights">
          {CRITERIA.map(({ key, sliderLabel }) => (
            <WeightSlider
              key={key}
              criterion={key}
              label={sliderLabel}
              value={weights[key]}
              onChange={(value) => setWeights((current) => ({ ...current, [key]: value }))}
            />
          ))}
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={openReport}>
          Emitir Relatório Técnico Preliminar
        </button>
      </div>

      {/* Radar e ranking */}
      <div className="screening-results">
        <div className="card-glass screening-radar-card">
          <h4 className="screening-radar-title">Diagrama Radar Comparativo das Tecnologias</h4>
          <div className="screening-radar">
            <RadarChart results={results} />
          </div>
        </div>

        <div aria-live="polite">
          <Ranking results={results} />
        </div>

        <details className="card-glass screening-method">
          <summary>Método e referências do screening</summary>
          <p>
            Fase 1 (Screening) do método de Câmara &amp; Gálvez-Martos (2022). Parâmetros{" "}
            <strong>Go/No-Go</strong> valem 1 dentro da faixa da literatura, 0,5 na faixa de incerteza ou sem
            dado e 0 fora dela; nota 0 elimina a tecnologia no campo. Parâmetros de{" "}
            <strong>Desempenho</strong> comparam os campos entre si (o melhor recebe 1). Em cada tema, a nota
            é a média entre a nota de referência da tecnologia e os parâmetros do campo; a aderência final
            pondera os temas pelos pesos ao lado. A maturidade segue o ESTMAP (Van Gessel et al., 2017).
          </p>
          <ol className="screening-references">
            {model.references.map((ref) => (
              <li key={ref.id}>{ref.citacao}</li>
            ))}
          </ol>
        </details>
      </div>
    </div>
  );
}
