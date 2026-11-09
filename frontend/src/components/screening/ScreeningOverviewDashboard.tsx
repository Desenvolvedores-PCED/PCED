"use client";

/**
 * Painel de visão geral do screening: apresenta as pontuações por campo e alternativa.
 * Os valores são exibidos como pontuações, sem conversão em percentuais.
 */

import { useState } from "react";

const ALTERNATIVES = [
  { key: "eorCo2", acronym: "EOR-CO2", name: "Recuperação avançada com CO₂" },
  { key: "ccs", acronym: "CCS", name: "Captura e armazenamento de CO₂" },
  { key: "caes", acronym: "CAES", name: "Armazenamento de energia por ar comprimido" },
  { key: "usgNg", acronym: "USG NG", name: "Estocagem subterrânea de gás natural" },
  { key: "usgH2", acronym: "USG H2", name: "Estocagem subterrânea de hidrogênio" },
  { key: "usgP2g", acronym: "USG P2G", name: "Power-to-Gas / metanação" },
] as const;

type AlternativeKey = (typeof ALTERNATIVES)[number]["key"];
type FieldScore = {
  field: string;
  utScore: number;
  scores: Record<AlternativeKey, number>;
};

const FIELD_SCORES: FieldScore[] = [
  {
    field: "Araças Leste",
    utScore: 30.037679,
    scores: { eorCo2: 0, ccs: 0, caes: 0, usgNg: 0, usgH2: 0, usgP2g: 0 },
  },
  {
    field: "Fazenda Azevedo Oeste",
    utScore: 29.52282,
    scores: { eorCo2: 0, ccs: 0, caes: 0, usgNg: 25.511797, usgH2: 0, usgP2g: 21.096186 },
  },
  {
    field: "Santana",
    utScore: 27.15653,
    scores: { eorCo2: 21.77965, ccs: 0, caes: 0, usgNg: 25.616301, usgH2: 0, usgP2g: 0 },
  },
  {
    field: "Beija Flor",
    utScore: 30.3694,
    scores: { eorCo2: 0, ccs: 0, caes: 0, usgNg: 0, usgH2: 0, usgP2g: 22.918401 },
  },
  {
    field: "Camaçari",
    utScore: 0,
    scores: { eorCo2: 0, ccs: 0, caes: 0, usgNg: 31.08588, usgH2: 0, usgP2g: 23.692332 },
  },
  {
    field: "Lagoa Verde",
    utScore: 0,
    scores: { eorCo2: 0, ccs: 0, caes: 0, usgNg: 29.745878, usgH2: 0, usgP2g: 22.294608 },
  },
  {
    field: "Bom Lugar / Riacho Quiricó",
    utScore: 29.336347,
    scores: { eorCo2: 29.336347, ccs: 0, caes: 0, usgNg: 0, usgH2: 0, usgP2g: 0 },
  },
  {
    field: "Pojuca Norte",
    utScore: 0,
    scores: {
      eorCo2: 0,
      ccs: 21.57045,
      caes: 22.013554,
      usgNg: 23.57045,
      usgH2: 23.569675,
      usgP2g: 19.616746,
    },
  },
];

const formatScore = (value: number) =>
  value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ScreeningOverviewDashboard() {
  const [selectedField, setSelectedField] = useState(FIELD_SCORES[0]!.field);
  const selected = FIELD_SCORES.find((item) => item.field === selectedField) ?? FIELD_SCORES[0]!;
  const maxScore = Math.ceil(
    Math.max(...FIELD_SCORES.flatMap((item) => ALTERNATIVES.map((alt) => item.scores[alt.key]))),
  );
  const rankedFields = [...FIELD_SCORES].sort((a, b) => b.utScore - a.utScore);

  return (
    <div className="screening-overview" aria-labelledby="screening-overview-heading">
      <div className="screening-overview-toolbar">
        <div>
          <span className="screening-overview-eyebrow">Painel comparativo</span>
          <p className="screening-overview-caption">
            Visão consolidada das pontuações dos campos para diferentes alternativas de uso do reservatório.
          </p>
        </div>
        <div className="screening-overview-filter">
          <label htmlFor="screening-overview-field">Selecionar campo / reservatório</label>
          <select
            id="screening-overview-field"
            className="form-control"
            value={selectedField}
            onChange={(event) => setSelectedField(event.target.value)}
          >
            {FIELD_SCORES.map((item) => (
              <option key={item.field} value={item.field}>
                {item.field}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="screening-overview-kpis">
        <article className="screening-overview-kpi">
          <span>Campos considerados</span>
          <strong>{FIELD_SCORES.length}</strong>
          <small>Registros apresentados no painel</small>
        </article>
        <article className="screening-overview-kpi">
          <span>Alternativas comparadas</span>
          <strong>{ALTERNATIVES.length}</strong>
          <small>Opções de uso do subsolo</small>
        </article>
        <article className="screening-overview-kpi">
          <span>UT Score · {selected.field}</span>
          <strong>{formatScore(selected.utScore)}</strong>
          <small>Pontuação apresentada para o campo selecionado</small>
        </article>
      </div>

      <div className="screening-overview-content">
        <section className="screening-overview-chart-card" aria-labelledby="screening-overview-chart-title">
          <div className="screening-overview-chart-head">
            <div>
              <h4 id="screening-overview-chart-title">Pontuação por alternativa tecnológica</h4>
              <p>{selected.field} · comparação das alternativas</p>
            </div>
            <span className="screening-overview-chart-unit">Escala de pontuação</span>
          </div>
          <div
            className="screening-overview-bars"
            role="img"
            aria-label={`Pontuações de seis alternativas para ${selected.field}`}
          >
            {ALTERNATIVES.map((alternative) => {
              const score = selected.scores[alternative.key];
              const width = maxScore ? (score / maxScore) * 100 : 0;
              return (
                <div className="screening-overview-bar-row" key={alternative.key}>
                  <div className="screening-overview-bar-label">
                    <strong>{alternative.acronym}</strong>
                    <span>{alternative.name}</span>
                  </div>
                  <div className="screening-overview-track" aria-hidden="true">
                    <svg viewBox="0 0 100 12" preserveAspectRatio="none">
                      <rect
                        className="screening-overview-track-bg"
                        x="0"
                        y="0"
                        width="100"
                        height="12"
                        rx="6"
                      />
                      <rect
                        className="screening-overview-fill"
                        x="0"
                        y="0"
                        width={width}
                        height="12"
                        rx="6"
                      />
                    </svg>
                  </div>
                  <div className="screening-overview-value">
                    <strong>{formatScore(score)}</strong>
                    <small>UT</small>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="screening-overview-note">
            Os valores são pontuações, não percentuais. Zeros foram mantidos e não foram reinterpretados
            automaticamente como reprovação ou ausência de dados.
          </p>
        </section>

        <section className="screening-overview-ranking" aria-labelledby="screening-overview-ranking-title">
          <h4 id="screening-overview-ranking-title">Campos analisados · UT Score</h4>
          <p>Selecione um campo para atualizar o gráfico e o indicador de pontuação.</p>
          <ol>
            {rankedFields.map((item) => (
              <li key={item.field}>
                <button
                  type="button"
                  className={item.field === selectedField ? "is-active" : ""}
                  onClick={() => setSelectedField(item.field)}
                  aria-pressed={item.field === selectedField}
                >
                  <span>{item.field}</span>
                  <strong>{formatScore(item.utScore)}</strong>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
