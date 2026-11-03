"use client";

/**
 * Visão agregada do screening geológico registrado na planilha aplicacao_ut.xlsx.
 * Usa somente intervalos com gabarito disponível; não representa taxa de sucesso operacional.
 */

import { useMemo, useState } from "react";

import { COMPLETE_INTERVALS } from "@/domain/geoagent/dataset";
import { TECHNOLOGIES } from "@/domain/geoagent/technologies";

const number = (value: number) => value.toLocaleString("pt-BR");
const percent = (value: number) => `${Math.round(value)}%`;

export function ScreeningOverviewDashboard() {
  const fields = useMemo(
    () => Array.from(new Set(COMPLETE_INTERVALS.map((interval) => interval.campo))).sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    ),
    [],
  );
  const [selectedField, setSelectedField] = useState("todos");

  const intervals = useMemo(
    () =>
      selectedField === "todos"
        ? COMPLETE_INTERVALS
        : COMPLETE_INTERVALS.filter((interval) => interval.campo === selectedField),
    [selectedField],
  );

  const results = useMemo(
    () =>
      TECHNOLOGIES.map((technology) => {
        const evaluated = intervals.filter((interval) => interval.planilha?.[technology.id]);
        const approved = evaluated.filter((interval) => !interval.planilha![technology.id].descartado).length;
        return {
          id: technology.id,
          acronym: technology.sigla,
          name: technology.nome,
          evaluated: evaluated.length,
          approved,
          rate: evaluated.length ? (approved / evaluated.length) * 100 : 0,
        };
      }),
    [intervals],
  );

  const analyzedFields = new Set(COMPLETE_INTERVALS.map((interval) => interval.campo)).size;
  const totalEvaluated = intervals.length;

  return (
    <div className="screening-overview">
      <div className="screening-overview-toolbar">
        <div>
          <span className="screening-overview-eyebrow">Base da planilha · Screening geológico</span>
          <p className="screening-overview-caption">
            Resultado Go/No-Go dos intervalos que possuem avaliação completa na base.
          </p>
        </div>
        <div className="screening-overview-filter">
          <label htmlFor="screening-overview-field">Campo / reservatório</label>
          <select
            id="screening-overview-field"
            className="form-control"
            value={selectedField}
            onChange={(event) => setSelectedField(event.target.value)}
          >
            <option value="todos">Todos os campos</option>
            {fields.map((field) => (
              <option key={field} value={field}>{field}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="screening-overview-kpis">
        <article className="screening-overview-kpi">
          <span>Intervalos avaliados</span>
          <strong>{number(totalEvaluated)}</strong>
          <small>{selectedField === "todos" ? "Base completa disponível" : "Intervalos do campo selecionado"}</small>
        </article>
        <article className="screening-overview-kpi">
          <span>Campos com dados completos</span>
          <strong>{number(analyzedFields)}</strong>
          <small>Na planilha de referência</small>
        </article>
        <article className="screening-overview-kpi">
          <span>Alternativas avaliadas</span>
          <strong>{number(TECHNOLOGIES.length)}</strong>
          <small>Siglas do método</small>
        </article>
      </div>

      <div className="screening-overview-chart-card">
        <div className="screening-overview-chart-head">
          <div>
            <h4>Resultado por alternativa tecnológica</h4>
            <p>Proporção de intervalos que não foram descartados pelas regras geológicas da planilha.</p>
          </div>
          <span className="screening-overview-chart-unit">Aprovação Go/No-Go</span>
        </div>
        {totalEvaluated ? (
          <div className="screening-overview-bars" role="img" aria-label="Gráfico de aprovação geológica por alternativa tecnológica">
            {results.map((result) => (
              <div className="screening-overview-bar-row" key={result.id}>
                <div className="screening-overview-bar-label">
                  <strong>{result.acronym}</strong>
                  <span>{result.name}</span>
                </div>
                <div className="screening-overview-track" aria-hidden="true">
                  <svg viewBox="0 0 100 12" preserveAspectRatio="none">
                    <rect className="screening-overview-track-bg" x="0" y="0" width="100" height="12" rx="6" />
                    <rect className="screening-overview-fill" x="0" y="0" width={result.rate} height="12" rx="6" />
                  </svg>
                </div>
                <div className="screening-overview-value">
                  <strong>{percent(result.rate)}</strong>
                  <small>{result.approved}/{result.evaluated}</small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="empty-state">Não há intervalos completos para o campo selecionado.</p>
        )}
        <p className="screening-overview-note">
          A fração exibida corresponde aos intervalos com avaliação disponível. Não deve ser interpretada
          como probabilidade de sucesso de um projeto ou como avaliação definitiva do campo.
        </p>
      </div>
    </div>
  );
}
