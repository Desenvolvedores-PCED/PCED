/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - MAP & GIS ENGINE
 * Mapa Espacial Interativo da Bacia do Recôncavo e Sumário de Categorias Dinâmico
 */

export class ReconcavoGISMap {
  constructor(fields) {
    this.svgContainer = document.getElementById("reconcavoMapSvg");
    this.fields = fields;
    this.currentCategory = "all";
    this.currentMethod = "all";
    this.activeLayers = {
      faults: true,
      pipelines: true,
      opc: true,
      environment: true
    };
    this.selectedField = null;
    this.init();
  }

  init() {
    this.renderBasinSvg();
    this.renderSidebarList();
    this.setupFilterEvents();
    this.setupLayerToggles();
  }

  renderBasinSvg() {
    if (!this.svgContainer) return;

    // Projeção Cartográfica Vetorial da Bacia do Recôncavo (viewBox 0 0 800 700)
    // O graben alongado N-S / NE-SW com a Baía de Todos os Santos ao sul
    const svgContent = `
      <defs>
        <!-- Gradientes para formações geológicas e água -->
        <linearGradient id="bayWaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f2b48" stop-opacity="0.9" />
          <stop offset="100%" stop-color="#08182b" stop-opacity="0.95" />
        </linearGradient>

        <linearGradient id="grabenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#142036" />
          <stop offset="50%" stop-color="#1a2942" />
          <stop offset="100%" stop-color="#121b2c" />
        </linearGradient>

        <linearGradient id="basementGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#0d1422" />
          <stop offset="100%" stop-color="#080c14" />
        </linearGradient>

        <!-- Filtros de Brilho / Glow para Elementos Tecnológicos -->
        <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>

        <filter id="glowCyan" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      <!-- Fundo Geral do Embasamento Cristalino Circundante -->
      <rect width="800" height="700" fill="url(#basementGrad)" />

      <!-- Grade Geográfica Sutil (Coordenadas UTM / Graus) -->
      <g stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="4 6">
        <line x1="100" y1="0" x2="100" y2="700" />
        <line x1="250" y1="0" x2="250" y2="700" />
        <line x1="400" y1="0" x2="400" y2="700" />
        <line x1="550" y1="0" x2="550" y2="700" />
        <line x1="700" y1="0" x2="700" y2="700" />

        <line x1="0" y1="120" x2="800" y2="120" />
        <line x1="0" y1="240" x2="800" y2="240" />
        <line x1="0" y1="360" x2="800" y2="360" />
        <line x1="0" y1="480" x2="800" y2="480" />
        <line x1="0" y1="600" x2="800" y2="600" />
      </g>

      <!-- Polígono Estrutural do Graben da Bacia do Recôncavo -->
      <path id="basinPolygon" d="
        M 380,60 
        C 430,70 510,120 540,190 
        C 570,250 560,340 540,410 
        C 520,470 480,540 440,610 
        C 390,660 330,670 290,640 
        C 250,600 240,520 250,450 
        C 260,370 270,300 290,220 
        C 310,140 340,70 380,60 Z"
        fill="url(#grabenGrad)" 
        stroke="rgba(245, 158, 11, 0.35)" 
        stroke-width="2" 
        stroke-dasharray="8 4"
      />

      <!-- Compartimentos Geológicos Sub-bacias (Anotações Estruturais) -->
      <g id="geologicalLabels" opacity="0.45" font-family="var(--font-mono)" font-size="11" fill="#94a3b8" letter-spacing="1">
        <text x="370" y="140">COMPARTIMENTO NORTE</text>
        <text x="440" y="320">COMPARTIMENTO CENTRAL</text>
        <text x="280" y="560">COMPARTIMENTO SUL</text>
        <text x="50" y="660" font-size="10">DATUM: SIRGAS 2000 | BACIA DO RECÔNCAVO (ONSHORE)</text>
      </g>

      <!-- Falhas Geológicas Principais (Camada Geológica) -->
      <g id="layerFaults" class="gis-layer ${this.activeLayers.faults ? '' : 'hidden'}">
        <!-- Falha de Salvador (Borda Leste Mestra) -->
        <path d="M 540,160 Q 570,300 520,460 T 420,620" 
              fill="none" stroke="#ef4444" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.75" />
        <text x="545" y="380" fill="#ef4444" font-size="10" font-family="var(--font-mono)" transform="rotate(78 545 380)">FALHA DE SALVADOR (BORDA LESTE)</text>

        <!-- Falha de Mata-Catu -->
        <path d="M 330,190 Q 420,310 470,440" 
              fill="none" stroke="#f97316" stroke-width="1.8" stroke-dasharray="4 2" opacity="0.65" />
        <text x="360" y="270" fill="#f97316" font-size="9" font-family="var(--font-mono)">FALHA DE MATA-CATU</text>

        <!-- Falha de Maragogipe (Borda Oeste) -->
        <path d="M 270,180 Q 240,340 230,520" 
              fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3" opacity="0.6" />
        <text x="180" y="360" fill="#ef4444" font-size="9" font-family="var(--font-mono)" transform="rotate(86 180 360)">FALHA DE MARAGOGIPE (BORDA OESTE)</text>
      </g>

      <!-- Área Marinha / Baía de Todos os Santos e Ilha de Itaparica -->
      <g id="layerGeography">
        <path d="
          M 210,540 
          C 260,530 320,550 360,590 
          C 390,620 410,650 430,700 
          L 150,700 
          L 150,580 Z" 
          fill="url(#bayWaterGrad)" 
          stroke="rgba(6, 182, 212, 0.4)" 
          stroke-width="1.5"
        />
        <text x="240" y="630" fill="rgba(34, 211, 238, 0.6)" font-size="12" font-weight="600" font-family="var(--font-display)">BAÍA DE TODOS OS SANTOS</text>

        <!-- Ilha de Itaparica -->
        <path d="M 270,610 C 290,600 300,630 280,660 C 265,650 260,630 270,610 Z" 
              fill="#18273d" stroke="rgba(34, 211, 238, 0.5)" stroke-width="1" />
        <text x="268" y="635" fill="#94a3b8" font-size="8" font-family="var(--font-sans)">Ilha de Itaparica</text>

        <!-- Costa de Salvador -->
        <path d="M 370,620 Q 400,630 420,680 L 450,700 L 410,700 Z" fill="#18273d" />
        <circle cx="395" cy="640" r="4" fill="#fbbf24" />
        <text x="405" y="644" fill="#ffffff" font-weight="700" font-size="11" font-family="var(--font-sans)">Salvador</text>
      </g>

      <!-- Malha de Dutos (Oleodutos e Gasodutos Interligados) -->
      <g id="layerPipelines" class="gis-layer ${this.activeLayers.pipelines ? '' : 'hidden'}">
        <!-- Gasoduto Tronco Pojuca-Camaçari-Salvador -->
        <path d="M 420,340 L 430,410 L 390,480 L 410,580 L 395,640" 
              fill="none" stroke="#06b6d4" stroke-width="3" stroke-linecap="round" opacity="0.8" />

        <!-- Oleoduto Água Grande / Taquipe / Candeias / RLAM (Mataripe) -->
        <path d="M 440,370 L 390,450 L 360,480 L 330,530" 
              fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 3" opacity="0.8" />

        <text x="445" y="440" fill="#06b6d4" font-size="9" font-family="var(--font-mono)">GASODUTO TRONCO</text>
        <text x="315" y="490" fill="#f59e0b" font-size="9" font-family="var(--font-mono)">OLEODUTO MATARIPE</text>
      </g>

      <!-- Áreas Ambientais / Manguezais Sensíveis -->
      <g id="layerEnvironment" class="gis-layer ${this.activeLayers.environment ? '' : 'hidden'}">
        <path d="M 310,530 Q 340,545 360,535 T 390,570" 
              fill="none" stroke="#10b981" stroke-width="5" opacity="0.3" stroke-linecap="round" />
        <text x="240" y="525" fill="#34d399" font-size="8" font-family="var(--font-sans)">Área de Preservação / Manguezal (APA BTS)</text>
      </g>

      <!-- Polígonos de Blocos de Oferta Permanente (OPC ANP) -->
      <g id="layerOpc" class="gis-layer ${this.activeLayers.opc ? '' : 'hidden'}">
        <rect x="420" y="160" width="80" height="60" 
              fill="rgba(139, 92, 246, 0.15)" stroke="rgba(139, 92, 246, 0.6)" stroke-width="1.5" stroke-dasharray="4 2" />
        <text x="425" y="180" fill="#c4b5fd" font-size="9" font-family="var(--font-mono)">BLOCO REC-T-128</text>
        <text x="425" y="195" fill="#a78bfa" font-size="7" font-family="var(--font-sans)">Oferta Permanente ANP</text>
      </g>

      <!-- Marcadores Dinâmicos de Campos de Petróleo & Gás -->
      <g id="fieldPinsGroup">
        ${this.generatePinsSvg()}
      </g>
    `;

    this.svgContainer.innerHTML = svgContent;
    this.attachPinEventListeners();
  }

  generatePinsSvg() {
    return this.fields.map(f => {
      let pinColor = "#f59e0b"; // default oil
      if (f.tipo === "gas") pinColor = "#3b82f6";
      if (f.tipo === "transicao") pinColor = "#10b981";
      if (f.tipo === "opc") pinColor = "#8b5cf6";

      const isFiltered = this.isFieldVisible(f);
      const opacity = isFiltered ? "1" : "0.15";
      const pointerEvents = isFiltered ? "all" : "none";

      return `
        <g class="map-pin-item ${f.id === this.selectedField ? 'active-pin' : ''}" 
           id="pin-${f.id}" 
           data-field-id="${f.id}"
           transform="translate(${f.mapX}, ${f.mapY})"
           style="opacity: ${opacity}; pointer-events: ${pointerEvents}; cursor: pointer;">
          
          <!-- Anel de Pulso Animado para Campos em Destaque -->
          <circle cx="0" cy="0" r="14" fill="${pinColor}" opacity="0.2" class="pin-pulse" />
          
          <!-- Marcador Central com Borda -->
          <circle cx="0" cy="0" r="8" fill="${pinColor}" stroke="#ffffff" stroke-width="2" filter="url(#glowGold)" />
          
          <!-- Rótulo do Campo -->
          <rect x="12" y="-12" width="${f.nome.length * 7.2 + 14}" height="22" rx="4" 
                fill="rgba(10, 14, 23, 0.85)" stroke="rgba(255,255,255,0.15)" stroke-width="1" />
          
          <text x="18" y="3" fill="#ffffff" font-family="var(--font-display)" font-size="10" font-weight="600">
            ${f.nome}
          </text>
        </g>
      `;
    }).join("");
  }

  isFieldVisible(field) {
    // Filtro por Categoria de Fluido / Uso
    if (this.currentCategory !== "all") {
      if (this.currentCategory === "oleo" && field.tipo !== "oleo") return false;
      if (this.currentCategory === "gas" && field.tipo !== "gas") return false;
      if (this.currentCategory === "transicao" && field.tipo !== "transicao") return false;
      if (this.currentCategory === "opc" && field.tipo !== "opc") return false;
    }

    // Filtro por Método de Elevação
    if (this.currentMethod !== "all") {
      if (field.metodoElevacao !== this.currentMethod) return false;
    }

    return true;
  }

  updatePinsVisibility() {
    this.fields.forEach(f => {
      const pinEl = document.getElementById(`pin-${f.id}`);
      if (pinEl) {
        const isVisible = this.isFieldVisible(f);
        pinEl.style.opacity = isVisible ? "1" : "0.15";
        pinEl.style.pointerEvents = isVisible ? "all" : "none";
      }
    });

    // Atualiza o contador de ativos visíveis
    const visibleCount = this.fields.filter(f => this.isFieldVisible(f)).length;
    const counterBadge = document.getElementById("visibleFieldsCounter");
    if (counterBadge) {
      counterBadge.textContent = `${visibleCount} de ${this.fields.length} campos`;
    }
  }

  renderSidebarList() {
    const listContainer = document.getElementById("fieldsQuickList");
    if (!listContainer) return;

    listContainer.innerHTML = this.fields.map(f => {
      let badgeClass = "badge-oil";
      if (f.tipo === "gas") badgeClass = "badge-gas";
      if (f.tipo === "transicao") badgeClass = "badge-transition";
      if (f.tipo === "opc") badgeClass = "badge-opc";

      return `
        <div class="field-quick-item ${this.selectedField === f.id ? 'active' : ''}" 
             data-field-id="${f.id}" id="sidebar-item-${f.id}">
          <div class="field-quick-info">
            <h4>${f.nome}</h4>
            <p>${f.operador} • ${f.municipio}</p>
          </div>
          <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
            <span class="badge ${badgeClass}">${f.tipo.toUpperCase()}</span>
            <span class="badge badge-method">${f.metodoElevacao}</span>
          </div>
        </div>
      `;
    }).join("");

    // Adiciona cliques na lista lateral
    listContainer.querySelectorAll(".field-quick-item").forEach(item => {
      item.addEventListener("click", () => {
        const fieldId = item.getAttribute("data-field-id");
        this.selectField(fieldId);
      });
    });
  }

  attachPinEventListeners() {
    document.querySelectorAll(".map-pin-item").forEach(pin => {
      pin.addEventListener("click", (e) => {
        const fieldId = pin.getAttribute("data-field-id");
        this.selectField(fieldId);
      });
    });
  }

  setupFilterEvents() {
    // Filtros de Categoria (Pills)
    document.querySelectorAll(".category-pill[data-filter]").forEach(pill => {
      pill.addEventListener("click", () => {
        document.querySelectorAll(".category-pill[data-filter]").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.currentCategory = pill.getAttribute("data-filter");
        this.updatePinsVisibility();
      });
    });

    // Filtros de Método de Elevação (Pills)
    document.querySelectorAll(".category-pill[data-method]").forEach(pill => {
      pill.addEventListener("click", () => {
        document.querySelectorAll(".category-pill[data-method]").forEach(p => p.classList.remove("active"));
        pill.classList.add("active");
        this.currentMethod = pill.getAttribute("data-method");
        this.updatePinsVisibility();
      });
    });
  }

  setupLayerToggles() {
    document.querySelectorAll(".map-layer-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const layer = btn.getAttribute("data-layer");
        this.activeLayers[layer] = !this.activeLayers[layer];
        btn.classList.toggle("active", this.activeLayers[layer]);
        
        const layerEl = document.getElementById(layer === "faults" ? "layerFaults" :
                                              layer === "pipelines" ? "layerPipelines" :
                                              layer === "environment" ? "layerEnvironment" : "layerOpc");
        if (layerEl) {
          layerEl.classList.toggle("hidden", !this.activeLayers[layer]);
        }
      });
    });
  }

  selectField(fieldId) {
    const field = this.fields.find(f => f.id === fieldId);
    if (!field) return;

    this.selectedField = fieldId;

    // Destaca no mapa
    document.querySelectorAll(".map-pin-item").forEach(p => p.classList.remove("active-pin"));
    const activePin = document.getElementById(`pin-${fieldId}`);
    if (activePin) activePin.classList.add("active-pin");

    // Destaca na lista lateral
    document.querySelectorAll(".field-quick-item").forEach(i => i.classList.remove("active"));
    const activeSidebar = document.getElementById(`sidebar-item-${fieldId}`);
    if (activeSidebar) activeSidebar.classList.add("active");

    // Abre a gaveta de detalhes completos do campo (Field Drawer)
    this.openFieldDrawer(field);
  }

  openFieldDrawer(field) {
    const drawerOverlay = document.getElementById("fieldDrawerOverlay");
    const drawerTitle = document.getElementById("drawerFieldTitle");
    const drawerSubtitle = document.getElementById("drawerFieldSubtitle");
    const drawerContent = document.getElementById("drawerFieldContent");

    if (!drawerOverlay || !drawerTitle || !drawerContent) return;

    drawerTitle.textContent = field.nome;
    drawerSubtitle.textContent = `${field.operador} • ${field.municipio} • Bacia do Recôncavo`;

    // Constrói o conteúdo dinâmico da gaveta com dados ANP, Acervo Científico e Multimídia
    drawerContent.innerHTML = `
      <!-- Dados Oficiais da ANP (Integração BI ANP) -->
      <div>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h4 style="color:var(--text-strong); font-size:0.95rem; display:flex; align-items:center; gap:6px;">
            Painel de Produção & BI ANP (Dados Atualizados)
          </h4>
          <span class="badge badge-opc">Fonte Oficial: ANP / BDEP</span>
        </div>

        <div class="field-stat-grid">
          <div class="stat-box">
            <div class="stat-val">${field.anpData.producaoOleoBblDia}</div>
            <div class="stat-lbl">Óleo (bbl/dia)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${field.anpData.producaoGasMilM3Dia}</div>
            <div class="stat-lbl">Gás (mil m³/d)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${field.anpData.pocosAtivos}</div>
            <div class="stat-lbl">Poços Ativos</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${field.anpData.bswMedio}%</div>
            <div class="stat-lbl">BSW Médio (Água)</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${field.anpData.grauApi}°</div>
            <div class="stat-lbl">Grau API</div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${field.anpData.profundidadeMediaM} m</div>
            <div class="stat-lbl">Profundidade Média</div>
          </div>
        </div>
      </div>

      <!-- Gráfico Simulado do Histórico dos Últimos 12 Meses -->
      <div style="background: var(--tint-1); border:1px solid var(--border-subtle); border-radius:var(--radius-md); padding:16px;">
        <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:10px;">
          <span style="color:var(--text-strong); font-weight:600;">Evolução da Produção (Últimos 12 Meses)</span>
          <span style="color:var(--color-primary-light); font-family:var(--font-mono);">Estável (+1.8%)</span>
        </div>
        <div style="display:flex; align-items:flex-end; gap:6px; height:80px; padding-top:10px;">
          ${field.anpData.historicoProducao12m.map((val, idx) => {
            const maxVal = Math.max(...field.anpData.historicoProducao12m, 1);
            const heightPct = Math.max((val / maxVal) * 100, 15);
            return `
              <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:4px;">
                <div style="width:100%; height:${heightPct}%; background:linear-gradient(to top, var(--color-primary-dark), var(--color-primary)); border-radius:2px 2px 0 0;" title="${val}"></div>
                <span style="font-size:0.6rem; color:var(--text-dim); font-family:var(--font-mono);">M${idx+1}</span>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <!-- Quem Opera & Equipe Local (Requisito do Quadro do Professor!) -->
      <div style="background:var(--bg-glass); border:1px solid var(--border-subtle); border-radius:var(--radius-md); padding:16px;">
        <h4 style="color:var(--text-strong); font-size:0.95rem; margin-bottom:10px; display:flex; align-items:center; gap:6px;">
          Quem Opera e Trabalha no Campo
        </h4>
        <div style="font-size:0.82rem; color:var(--text-muted); line-height:1.6;">
          <p><strong>Concessionário / Operador:</strong> ${field.operador}</p>
          <p><strong>Logística de Escoamento:</strong> ${field.logistica.escoamento}</p>
          <p><strong>Instalações de Superfície:</strong> ${field.logistica.instalacoes}</p>
          <p><strong>Equipe Operacional:</strong> ${field.logistica.equipeLocal}</p>
          <p style="margin-top:6px;"><strong>Grupos de Pesquisa & Instituições:</strong> 
            ${field.logistica.pesquisaInstituicoes.map(inst => `<span class="badge badge-method" style="margin-right:4px;">${inst}</span>`).join("")}
          </p>
        </div>
      </div>

      <!-- Acervo Científico & Produção Acadêmica Pública (Papers, TCCs, Teses) -->
      <div>
        <h4 style="color:var(--text-strong); font-size:0.95rem; margin-bottom:12px; display:flex; align-items:center; gap:6px;">
          Acervo Científico & Produção Acadêmica do Campo (${field.academicPapers.length})
        </h4>
        ${field.academicPapers.map(paper => `
          <div class="academic-paper-card">
            <h5>${paper.titulo}</h5>
            <div class="paper-meta">
              <strong>${paper.tipo}</strong> • ${paper.autor} (${paper.ano}) • ${paper.instituicao}
            </div>
            <p style="margin-top:6px; color:var(--text-soft); font-size:0.78rem; line-height:1.4;">${paper.resumo}</p>
          </div>
        `).join("")}
      </div>

      <!-- Entrevista com Expert e Depoimento de Campo (Áudio e Multimídia) -->
      <div>
        <h4 style="color:var(--text-strong); font-size:0.95rem; margin-bottom:12px; display:flex; align-items:center; gap:6px;">
          Entrevistas de Experts & Depoimentos de Campo
        </h4>
        
        <!-- Player de Áudio Simulado Funcional -->
        <div class="audio-player-card">
          <button class="audio-play-btn" onclick="toggleAudioSimulation(this)" aria-label="Reproduzir entrevista" aria-pressed="false">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>
          </button>
          <div class="audio-waveform-wrapper">
            <div class="audio-info">
              <span class="audio-title">${field.midia.entrevistaExpert.entrevistado}</span>
              <span class="audio-time">${field.midia.entrevistaExpert.duracao}</span>
            </div>
            <div class="audio-progress-bar">
              <div class="audio-progress-fill"></div>
            </div>
            <div style="font-size:0.7rem; color:var(--text-dim); margin-top:4px;">
              ${field.midia.entrevistaExpert.tema}
            </div>
          </div>
        </div>

        <!-- Trecho da Transcrição -->
        <div style="font-size:0.78rem; color:var(--text-soft); font-style:italic; background:var(--surface-inset); border-left:2px solid var(--color-primary); padding:8px 12px; margin-top:8px; border-radius:0 4px 4px 0;">
          "${field.midia.entrevistaExpert.trechoTranscricao}"
        </div>

        <!-- Depoimento do Trabalhador -->
        <div style="margin-top:14px; background:rgba(16, 185, 129, 0.06); border:1px solid rgba(16, 185, 129, 0.2); border-radius:var(--radius-md); padding:12px;">
          <div style="font-size:0.8rem; font-weight:600; color:var(--color-emerald-light); margin-bottom:4px;">
            Depoimento: ${field.midia.depoimentoTrabalhador.autor} (${field.midia.depoimentoTrabalhador.tempoAtuacao})
          </div>
          <div style="font-size:0.78rem; color:var(--text-soft); line-height:1.4;">
            "${field.midia.depoimentoTrabalhador.depoimento}"
          </div>
        </div>
      </div>

      <!-- Ações Rápidas -->
      <div style="display:flex; gap:12px; margin-top:10px;">
        ${field.rvDisponivel ? `
          <button class="btn btn-primary" style="flex:1;" onclick="openSimulatorWithField('${field.id}')">
            Abrir no Simulador 3D / RV
          </button>
        ` : `
          <button class="btn btn-secondary" style="flex:1;" disabled>
            RV em Desenvolvimento
          </button>
        `}
        <button class="btn btn-cyan" onclick="askAiAboutField('${field.nome}')">
          Consultar IA
        </button>
      </div>
    `;

    drawerOverlay.classList.add("open");
  }

  closeFieldDrawer() {
    const drawerOverlay = document.getElementById("fieldDrawerOverlay");
    if (drawerOverlay) drawerOverlay.classList.remove("open");
  }
}

// Funções globais de apoio ao mapa
const PLAY_ICON_PATH = "M8 5v14l11-7z";
const PAUSE_ICON_PATH = "M7 5h4v14H7zM13 5h4v14h-4z";

function toggleAudioSimulation(btn) {
  const playing = btn.getAttribute("aria-pressed") !== "true";
  btn.setAttribute("aria-pressed", String(playing));
  btn.setAttribute("aria-label", playing ? "Pausar entrevista" : "Reproduzir entrevista");
  btn.querySelector("path").setAttribute("d", playing ? PAUSE_ICON_PATH : PLAY_ICON_PATH);
  btn.style.background = playing ? "var(--color-emerald)" : "var(--color-primary)";
}

function openSimulatorWithField(fieldId) {
  const mapOverlay = document.getElementById("fieldDrawerOverlay");
  if (mapOverlay) mapOverlay.classList.remove("open");

  // Redireciona diretamente para a página dedicada do simulador RV
  window.location.href = `rv.html?campo=${fieldId}`;
}

function askAiAboutField(fieldName) {
  if (window.pcedAiChat) {
    window.pcedAiChat.openChat();
    window.pcedAiChat.sendUserPrompt(`Explique os aspectos técnicos, histórico de produção e método de elevação do ${fieldName}.`);
  }
}

// Usadas pelos botões (onclick) do HTML gerado na gaveta do campo
window.toggleAudioSimulation = toggleAudioSimulation;
window.openSimulatorWithField = openSimulatorWithField;
window.askAiAboutField = askAiAboutField;
