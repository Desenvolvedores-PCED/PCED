/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - MULTI-CRITERIA SCREENING ENGINE
 * Simulador de Screening de Novos Usos dos Reservatórios Geológicos
 */

export class GeologicalScreeningSimulator {
  constructor(data) {
    this.technologies = data.screeningTechnologies;
    this.fields = data.fields;
    this.selectedField = "miranga"; // Default com alto potencial CCUS
    
    // Pesos Padrão (1 a 5 ou 0 a 100%)
    this.weights = {
      geologiaSelo: 90,
      viabilidadeTecnica: 85,
      superficieDutos: 80,
      meioAmbiente: 90,
      segurancaRiscos: 85,
      aspectosSociais: 75,
      economiaCapex: 70,
      regulacaoMarco: 80
    };

    this.results = [];
    this.init();
  }

  init() {
    this.setupWeightListeners();
    this.setupFieldSelectListener();
    this.calculateScores();
    this.renderRanking();
    this.renderRadarChart();
    this.setupReportButton();
  }

  setupWeightListeners() {
    const criteriaKeys = [
      "geologiaSelo", "viabilidadeTecnica", "superficieDutos",
      "meioAmbiente", "segurancaRiscos", "aspectosSociais",
      "economiaCapex", "regulacaoMarco"
    ];

    criteriaKeys.forEach(key => {
      const slider = document.getElementById(`weight_${key}`);
      const valLabel = document.getElementById(`val_${key}`);
      if (slider) {
        slider.addEventListener("input", (e) => {
          this.weights[key] = parseInt(e.target.value);
          if (valLabel) valLabel.textContent = `${this.weights[key]}%`;
          this.calculateScores();
          this.renderRanking();
          this.renderRadarChart();
        });
      }
    });
  }

  setupFieldSelectListener() {
    const select = document.getElementById("screeningFieldSelect");
    if (select) {
      select.innerHTML = this.fields.map(f => `
        <option value="${f.id}" ${f.id === this.selectedField ? 'selected' : ''}>
          ${f.nome} (${f.formacoes}) - ${f.status}
        </option>
      `).join("");

      select.addEventListener("change", (e) => {
        this.selectedField = e.target.value;
        this.calculateScores();
        this.renderRanking();
        this.renderRadarChart();
      });
    }
  }

  calculateScores() {
    // Ponderação Multicritério com normalização
    let totalWeight = 0;
    Object.values(this.weights).forEach(w => totalWeight += w);
    if (totalWeight === 0) totalWeight = 1;

    // Fator específico do campo selecionado
    const fieldObj = this.fields.find(f => f.id === this.selectedField);
    const depth = fieldObj ? fieldObj.anpData.profundidadeMediaM : 1500;
    const isGas = fieldObj && fieldObj.tipo === "gas";

    this.results = this.technologies.map(tech => {
      let weightedSum = 0;

      // Ajustes específicos do campo na tecnologia
      const adjustedCriteria = { ...tech.criteriosBase };

      // Se for muito raso (< 800m), CCUS sofre penalidade por não atingir estado supercrítico
      if (tech.id === "ccus" && depth < 800) {
        adjustedCriteria.geologiaSelo -= 25;
        adjustedCriteria.viabilidadeTecnica -= 20;
      }
      // Se for campo de gás e UGS (armazenamento de gás), bônus de infraestrutura
      if (tech.id === "ugs" && isGas) {
        adjustedCriteria.superficieDutos = 98;
        adjustedCriteria.viabilidadeTecnica = 96;
      }

      Object.keys(this.weights).forEach(key => {
        const critVal = adjustedCriteria[key] || 70;
        const weightVal = this.weights[key] || 50;
        weightedSum += critVal * weightVal;
      });

      const finalScore = Math.round(weightedSum / totalWeight);

      return {
        ...tech,
        finalScore: finalScore,
        adjustedCriteria: adjustedCriteria
      };
    });

    // Ordena por pontuação decrescente
    this.results.sort((a, b) => b.finalScore - a.finalScore);
  }

  renderRanking() {
    const listContainer = document.getElementById("screeningRankingList");
    if (!listContainer) return;

    listContainer.innerHTML = this.results.map((tech, rank) => {
      let rankBadge = rank === 0 ? "1º · Recomendação Principal" :
                      rank === 1 ? "2º · Alternativa" :
                      rank === 2 ? "3º · Alternativa" : `${rank + 1}ª Posição`;

      let scoreColor = tech.finalScore >= 80 ? "var(--color-emerald-light)" :
                       tech.finalScore >= 70 ? "var(--color-primary-light)" : "var(--color-danger)";

      return `
        <div class="card-glass" style="margin-bottom: 14px; border-left: 4px solid ${tech.cor};">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 8px;">
            <div>
              <span class="badge badge-method" style="margin-bottom:4px;">${rankBadge}</span>
              <h4 style="color:var(--text-strong); font-size:1.05rem;">${tech.nome}</h4>
              <p style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">${tech.tag} • Potencial: ${tech.potencialBacia}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-size:1.6rem; font-family:var(--font-mono); font-weight:800; color:${scoreColor};">
                ${tech.finalScore}%
              </div>
              <div style="font-size:0.68rem; color:var(--text-dim); text-transform:uppercase;">Aderência Geral</div>
            </div>
          </div>

          <p style="font-size:0.8rem; color:var(--text-soft); line-height:1.5; margin-bottom:12px;">
            ${tech.descricao}
          </p>

          <!-- Barra de Progresso Visual -->
          <div style="width:100%; height:8px; background: var(--tint-2); border-radius:var(--radius-full); overflow:hidden; margin-bottom:12px;">
            <div style="height:100%; width:${tech.finalScore}%; background:linear-gradient(90deg, ${tech.cor}, var(--color-cyan)); border-radius:var(--radius-full);"></div>
          </div>

          <!-- Lacunas de Dados e Riscos (Data Gaps) -->
          <details style="font-size:0.76rem; color:var(--text-muted); background:var(--surface-inset); border-radius:var(--radius-sm); padding:6px 10px;">
            <summary style="cursor:pointer; color:var(--color-cyan-light); font-weight:600;">
              Lacunas de Dados & Próximos Estudos Identificados (${tech.dataGaps.length})
            </summary>
            <ul style="margin-top:6px; padding-left:18px; line-height:1.4;">
              ${tech.dataGaps.map(gap => `<li>${gap}</li>`).join("")}
            </ul>
          </details>
        </div>
      `;
    }).join("");
  }

  renderRadarChart() {
    const radarContainer = document.getElementById("screeningRadarSvg");
    if (!radarContainer) return;

    const width = 420;
    const height = 400;
    const centerX = width / 2;
    const centerY = height / 2;
    const maxRadius = 140;

    const dimensions = [
      { key: "geologiaSelo", label: "Geologia/Selo" },
      { key: "viabilidadeTecnica", label: "Engenharia" },
      { key: "superficieDutos", label: "Superfície" },
      { key: "meioAmbiente", label: "Meio Ambiente" },
      { key: "segurancaRiscos", label: "Segurança" },
      { key: "aspectosSociais", label: "Social" },
      { key: "economiaCapex", label: "Economia" },
      { key: "regulacaoMarco", label: "Regulação" }
    ];

    const numAxes = dimensions.length;
    const angleStep = (Math.PI * 2) / numAxes;

    // Constrói círculos concêntricos de referência (20%, 40%, 60%, 80%, 100%)
    let gridSvg = "";
    [0.2, 0.4, 0.6, 0.8, 1.0].forEach(level => {
      const r = maxRadius * level;
      gridSvg += `<circle cx="${centerX}" cy="${centerY}" r="${r}" fill="none" style="stroke:var(--border-subtle)" stroke-width="1" />`;
    });

    // Eixos radiais e rótulos
    let axesSvg = "";
    dimensions.forEach((dim, i) => {
      const angle = i * angleStep - Math.PI / 2;
      const x = centerX + Math.cos(angle) * maxRadius;
      const y = centerY + Math.sin(angle) * maxRadius;

      axesSvg += `<line x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}" style="stroke:var(--border-medium)" stroke-width="1" />`;

      const labelDist = maxRadius + 22;
      const lx = centerX + Math.cos(angle) * labelDist;
      const ly = centerY + Math.sin(angle) * labelDist + 4;
      axesSvg += `<text x="${lx}" y="${ly}" font-family="var(--font-mono)" font-size="9" style="fill:var(--text-muted)" text-anchor="middle">${dim.label}</text>`;
    });

    // Desenha polígonos das duas principais tecnologias concorrentes
    let polygonsSvg = "";
    const top2 = this.results.slice(0, 2);

    top2.forEach((tech, idx) => {
      const points = dimensions.map((dim, i) => {
        const val = tech.adjustedCriteria[dim.key] || 50;
        const normR = (val / 100) * maxRadius;
        const angle = i * angleStep - Math.PI / 2;
        const px = centerX + Math.cos(angle) * normR;
        const py = centerY + Math.sin(angle) * normR;
        return `${px},${py}`;
      }).join(" ");

      const fillColor = idx === 0 ? "rgba(16, 185, 129, 0.25)" : "rgba(245, 158, 11, 0.2)";
      const strokeColor = idx === 0 ? "var(--color-emerald)" : "var(--color-primary)";

      polygonsSvg += `
        <polygon points="${points}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="2.5" />
      `;
    });

    radarContainer.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" width="100%" height="100%">
        ${gridSvg}
        ${axesSvg}
        ${polygonsSvg}
        
        <!-- Legenda do Gráfico Radar -->
        <g transform="translate(15, 380)" font-family="var(--font-sans)" font-size="10">
          <circle cx="5" cy="0" r="4" fill="var(--color-emerald)" />
          <text x="14" y="3" style="fill:var(--text-strong)">${top2[0] ? top2[0].nome : 'Top 1'}</text>
          
          <circle cx="210" cy="0" r="4" fill="var(--color-primary)" />
          <text x="220" y="3" style="fill:var(--text-strong)">${top2[1] ? top2[1].nome : 'Top 2'}</text>
        </g>
      </svg>
    `;
  }

  setupReportButton() {
    const btn = document.getElementById("btnGenerateScreeningReport");
    if (!btn) return;

    btn.addEventListener("click", () => {
      const fieldObj = this.fields.find(f => f.id === this.selectedField);
      const topTech = this.results[0];

      const reportHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Relatório Preliminar de Screening - PCED</title>
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            .header { border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
            h1 { font-size: 20px; margin: 0 0 6px 0; color: #0f172a; }
            h2 { font-size: 16px; margin-top: 20px; color: #334155; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
            th { background: #f1f5f9; }
            .badge { background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-weight: bold; }
            .disclaimer { margin-top: 30px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>PORTAL CAMPO ESCOLA DIGITAL E NOVOS USOS DOS RESERVATÓRIOS</h1>
            <p><strong>Relatório Técnico Preliminar de Screening Multicritério</strong> • Versão 2026.1</p>
            <p><strong>Ativo Avaliado:</strong> ${fieldObj ? fieldObj.nome : 'Recôncavo'} | <strong>Operador:</strong> ${fieldObj ? fieldObj.operador : 'N/A'}</p>
          </div>

          <h2>1. Resumo Executivo e Recomendação Preliminar</h2>
          <p>Com base na ponderação de critérios técnicos, geológicos, regulatórios e econômicos para a Bacia do Recôncavo, a alternativa tecnológica prioritária identificada foi <strong>${topTech.nome}</strong> com índice de aderência de <strong>${topTech.finalScore}%</strong>.</p>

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
              ${this.results.map((r, i) => `
                <tr>
                  <td>${i+1}º</td>
                  <td><strong>${r.nome}</strong></td>
                  <td>${r.tag}</td>
                  <td><span class="badge">${r.finalScore}%</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <h2>3. Lacunas de Informação & Recomendações de Próxima Fase</h2>
          <ul>
            ${topTech.dataGaps.map(g => `<li>${g}</li>`).join("")}
          </ul>

          <div class="disclaimer">
            <strong>AVISO LEGAL E ISENÇÃO TÉCNICA:</strong> Este relatório é emitido em caráter preliminar e acadêmico para fins de triagem (Screening TRL 5). Não substitui simulação de reservatório composicional dinâmica ou projetos executivos com Anotação de Responsabilidade Técnica (ART/CREA). Cada autor e operador responde por suas respectivas análises.
          </div>
        </body>
        </html>
      `;

      const reportWindow = window.open("", "_blank");
      if (reportWindow) {
        reportWindow.document.write(reportHtml);
        reportWindow.document.close();
        reportWindow.focus();
      }
    });
  }
}
