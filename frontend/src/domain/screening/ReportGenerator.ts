/**
 * Relatório Técnico Preliminar de Screening, aberto numa nova janela para leitura ou impressão.
 *
 * Segurança: o documento é montado com o template html``, então nomes e textos vindos da
 * API são escapados antes de irem para a janela nova (que é da mesma origem do site; um
 * script injetado ali teria acesso a ele). O estilo vem de um arquivo CSS externo
 * (public/screening-report.css), compatível com a CSP sem estilo inline. O documento não
 * tem nenhum script.
 */

import { html, type SafeHtml } from "@/lib/security/html";
import type { Field, ScreeningReference } from "@/types/api";

import { type ScoredTechnology, ScreeningModel } from "./ScreeningModel";

export interface ReportInput {
  field?: Field;
  results: ScoredTechnology[];
  references?: ScreeningReference[];
}

type OpenWindow = (url: string, target: string) => Window | null;

export class ReportGenerator {
  private readonly stylesheetUrl: string;
  private readonly openWindow: OpenWindow;

  /**
   * @param stylesheetUrl endereço absoluto do CSS do relatório
   * @param openWindow permite trocar window.open nos testes
   */
  constructor({ stylesheetUrl, openWindow }: { stylesheetUrl?: string; openWindow?: OpenWindow } = {}) {
    this.stylesheetUrl = stylesheetUrl ?? new URL("/screening-report.css", window.location.href).href;
    this.openWindow = openWindow ?? ((url, target) => window.open(url, target));
  }

  /** Monta o HTML completo do relatório. */
  static build({
    field,
    results,
    references = [],
    stylesheetUrl,
  }: ReportInput & { stylesheetUrl: string }): SafeHtml {
    const viable = results.filter((r) => !r.eliminada);
    const eliminated = results.filter((r) => r.eliminada);
    const top = viable[0];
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
          ${
            top
              ? html`<p>
                  Com base na ponderação de critérios técnicos, geológicos, regulatórios e econômicos para a
                  Bacia do Recôncavo, a alternativa tecnológica prioritária identificada foi
                  <strong>${top.nome}</strong> com índice de aderência de <strong>${top.finalScore}%</strong>.
                </p>`
              : html`<p>Nenhuma tecnologia atende aos critérios eliminatórios (Go/No-Go) neste campo.</p>`
          }
          ${field?.reservatorio?.fonte ? html`<p><em>Dados de reservatório: ${field.reservatorio.fonte}</em></p>` : ""}

          <h2>2. Ranking das Alternativas Tecnológicas Analisadas</h2>
          <table>
            <thead>
              <tr>
                <th>Posição</th>
                <th>Tecnologia de Uso do Subsolo</th>
                <th>Categoria</th>
                <th>Maturidade (ESTMAP)</th>
                <th>Aderência</th>
              </tr>
            </thead>
            <tbody>
              ${results.map(
                (r, i) =>
                  html` <tr>
                    <td>${r.eliminada ? "—" : `${i + 1}º`}</td>
                    <td><strong>${r.nome}</strong></td>
                    <td>${r.tag}</td>
                    <td>${ScreeningModel.maturityLabel(r.maturidade?.nivel) || "—"}</td>
                    <td><span class="badge">${r.eliminada ? "Eliminada" : `${r.finalScore}%`}</span></td>
                  </tr>`,
              )}
            </tbody>
          </table>

          <h2>3. Tecnologias Eliminadas pelos Critérios Go/No-Go</h2>
          ${
            eliminated.length
              ? html`<ul>
                  ${eliminated.map(
                    (r) =>
                      html`<li>
                        <strong>${r.nome}</strong>:
                        ${r.motivosEliminacao.map((e) => `${e.nome} ${e.valor} (exige ${e.criterio})`).join("; ")}
                      </li>`,
                  )}
                </ul>`
              : html`<p>Nenhuma tecnologia foi eliminada neste campo.</p>`
          }

          <h2>4. Lacunas de Informação & Recomendações de Próxima Fase</h2>
          <ul>
            ${(top ?? results[0])?.dataGaps.map((gap) => html`<li>${gap}</li>`)}
          </ul>

          ${
            references.length
              ? html`<h2>5. Referências do Método</h2>
                  <ol>
                    ${references.map((ref) => html`<li>${ref.citacao}</li>`)}
                  </ol>`
              : ""
          }

          <div class="disclaimer">
            <strong>AVISO LEGAL E ISENÇÃO TÉCNICA:</strong> Este relatório é emitido em caráter preliminar e
            acadêmico para fins de triagem (Screening TRL 5). Não substitui simulação de reservatório
            composicional dinâmica ou projetos executivos com Anotação de Responsabilidade Técnica (ART/CREA).
            Cada autor e operador responde por suas respectivas análises.
          </div>
        </body>
      </html>`;
  }

  /** Abre o relatório numa nova aba. Não faz nada se o navegador bloquear a janela. */
  open({ field, results, references = [] }: ReportInput): void {
    if (!results.length) return;
    const reportWindow = this.openWindow("", "_blank");
    if (!reportWindow) return;
    const doc = reportWindow.document;
    doc.open();
    // Conteúdo já escapado pelo template html``
    doc.write(
      ReportGenerator.build({ field, results, references, stylesheetUrl: this.stylesheetUrl }).toString(),
    );
    doc.close();
    reportWindow.focus();
  }
}
