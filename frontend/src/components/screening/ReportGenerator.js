/**
 * Relatório Técnico Preliminar de Screening, aberto numa nova janela para
 * leitura ou impressão.
 *
 * Segurança: o documento é montado com o template html``, então nomes e
 * textos vindos da API são escapados antes de irem para a janela nova (que é
 * da mesma origem do site; um script injetado ali teria acesso a ele). O
 * estilo vem de um arquivo CSS externo, compatível com uma CSP sem 'unsafe-inline'.
 */

import { html } from "../../core/html.js";

export class ReportGenerator {
  /**
   * @param {{ stylesheetUrl?: string, openWindow?: (url: string, target: string) => Window | null }} [options]
   *   stylesheetUrl: endereço absoluto do CSS do relatório;
   *   openWindow: permite trocar window.open nos testes.
   */
  constructor({ stylesheetUrl, openWindow } = {}) {
    this.stylesheetUrl =
      stylesheetUrl ?? new URL(`${import.meta.env.BASE_URL}screening-report.css`, window.location.href).href;
    this.openWindow = openWindow ?? ((url, target) => window.open(url, target));
  }

  /**
   * Monta o HTML completo do relatório.
   * @param {{ field?: any, results: import("./ScreeningModel.js").ScoredTechnology[], stylesheetUrl: string }} input
   * @returns {import("../../core/html.js").SafeHtml}
   */
  static build({ field, results, stylesheetUrl }) {
    const top = results[0];
    return html`<!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <title>Relatório Preliminar de Screening - PCED</title>
          <link rel="stylesheet" href="${stylesheetUrl}" />
        </head>
        <body>
          <div class="header">
            <h1>PORTAL CAMPO ESCOLA DIGITAL E NOVOS USOS DOS RESERVATÓRIOS</h1>
            <p><strong>Relatório Técnico Preliminar de Screening Multicritério</strong> • Versão 2026.1</p>
            <p>
              <strong>Ativo Avaliado:</strong> ${field ? field.nome : "Recôncavo"} |
              <strong>Operador:</strong> ${field ? field.operador : "N/A"}
            </p>
          </div>

          <h2>1. Resumo Executivo e Recomendação Preliminar</h2>
          <p>
            Com base na ponderação de critérios técnicos, geológicos, regulatórios e econômicos para a Bacia
            do Recôncavo, a alternativa tecnológica prioritária identificada foi
            <strong>${top.nome}</strong> com índice de aderência de <strong>${top.finalScore}%</strong>.
          </p>

          <h2>2. Ranking das Alternativas Tecnológicas Analisadas</h2>
          <table>
            <thead>
              <tr>
                <th>Posição</th>
                <th>Tecnologia de Uso do Subsolo</th>
                <th>Categoria</th>
                <th>Aderência</th>
              </tr>
            </thead>
            <tbody>
              ${results.map(
                (r, i) =>
                  html` <tr>
                    <td>${i + 1}º</td>
                    <td><strong>${r.nome}</strong></td>
                    <td>${r.tag}</td>
                    <td><span class="badge">${r.finalScore}%</span></td>
                  </tr>`,
              )}
            </tbody>
          </table>

          <h2>3. Lacunas de Informação & Recomendações de Próxima Fase</h2>
          <ul>
            ${top.dataGaps.map((gap) => html`<li>${gap}</li>`)}
          </ul>

          <div class="disclaimer">
            <strong>AVISO LEGAL E ISENÇÃO TÉCNICA:</strong> Este relatório é emitido em caráter preliminar e
            acadêmico para fins de triagem (Screening TRL 5). Não substitui simulação de reservatório
            composicional dinâmica ou projetos executivos com Anotação de Responsabilidade Técnica (ART/CREA).
            Cada autor e operador responde por suas respectivas análises.
          </div>
        </body>
      </html>`;
  }

  /**
   * Abre o relatório numa nova aba. Não faz nada se o navegador bloquear a janela.
   * @param {{ field?: any, results: import("./ScreeningModel.js").ScoredTechnology[] }} input
   */
  open({ field, results }) {
    if (!results.length) return;
    const reportWindow = this.openWindow("", "_blank");
    if (!reportWindow) return;
    const doc = reportWindow.document;
    doc.open();
    // Conteúdo já escapado pelo template html``
    doc.write(ReportGenerator.build({ field, results, stylesheetUrl: this.stylesheetUrl }).toString());
    doc.close();
    reportWindow.focus();
  }
}
