/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - MAIN APPLICATION ORCHESTRATOR
 * Suporta navegação modular na plataforma PCED e páginas integradas
 */

document.addEventListener("DOMContentLoaded", () => {
  // Renderiza componentes presentes na página atual
  renderResearchTeam();
  renderSponsors();
  renderThematicModules();
  renderRegulatoryMilestones();
  renderCollaborationDemands();

  // Inicializa motores interativos se os elementos correspondentes existirem
  if (document.getElementById("reconcavoMapSvg")) {
    window.pcedGisMap = new ReconcavoGISMap();
  }

  if (document.getElementById("pcedSimCanvas")) {
    window.pcedSimInstance = new PCEDDigitalTwinSimulation();
  }

  if (document.getElementById("screeningRadarSvg")) {
    window.pcedScreeningInstance = new GeologicalScreeningSimulator();
  }

  if (document.getElementById("aiChatDrawer")) {
    window.pcedAiChat = new PCEDAIAssistant();
  }

  window.pcedModals = new PCEDModalManager();

  // Navegação suave em âncoras na mesma página
  setupSmoothScrollNav();
});

/**
 * Navegação suave em links de âncoras da página PCED
 */
function setupSmoothScrollNav() {
  const navLinks = document.querySelectorAll('.nav-menu a[href^="#"]');
  navLinks.forEach(link => {
    link.addEventListener("click", (e) => {
      const targetId = link.getAttribute("href").replace("#", "");
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        e.preventDefault();
        navLinks.forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

/**
 * Renderiza Membros do Grupo de Pesquisa
 */
function renderResearchTeam() {
  const teamGrid = document.getElementById("researchTeamGrid");
  if (!teamGrid || !window.PCED_DATA) return;

  teamGrid.innerHTML = PCED_DATA.researchTeam.map(member => `
    <div class="card-glass" style="display:flex; flex-direction:column; justify-content:space-between;">
      <div>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
          <div style="width:48px; height:48px; border-radius:var(--radius-full); background:linear-gradient(135deg, var(--color-primary), var(--color-cyan)); display:flex; align-items:center; justify-content:center; font-weight:700; color:#0a0e17; font-size:1.1rem; box-shadow:0 0 12px var(--color-primary-glow);">
            ${member.nome.split(" ").map(n => n[0]).slice(0, 2).join("")}
          </div>
          <div>
            <h4 style="color:#ffffff; font-size:1rem; font-family:var(--font-display);">${member.nome}</h4>
            <div style="font-size:0.75rem; color:var(--color-primary-light); font-weight:600;">${member.cargo}</div>
          </div>
        </div>
        <p style="font-size:0.8rem; color:#cbd5e1; line-height:1.5; margin-bottom:10px;">
          ${member.bio}
        </p>
      </div>
      <div style="border-top:1px solid var(--border-subtle); padding-top:10px; margin-top:8px; display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:0.72rem; color:var(--text-dim);">${member.instituicao}</span>
        <span class="badge badge-method">${member.area}</span>
      </div>
    </div>
  `).join("");
}

/**
 * Renderiza Patrocinadores e Apoiadores
 */
function renderSponsors() {
  const sponsorsRow = document.getElementById("sponsorsRow");
  if (!sponsorsRow || !window.PCED_DATA) return;

  sponsorsRow.innerHTML = PCED_DATA.sponsors.map(sp => `
    <div style="background:rgba(255, 255, 255, 0.03); border:1px solid var(--border-subtle); border-radius:var(--radius-md); padding:14px 20px; display:flex; align-items:center; gap:12px; min-width:180px;">
      <div style="width:10px; height:10px; border-radius:50%; background:var(--color-primary);"></div>
      <div>
        <div style="font-weight:700; color:#ffffff; font-size:0.95rem;">${sp.nome}</div>
        <div style="font-size:0.72rem; color:var(--text-muted);">${sp.desc}</div>
      </div>
    </div>
  `).join("");
}

/**
 * Renderiza os 11 Eixos Temáticos Transversais
 */
function renderThematicModules() {
  const container = document.getElementById("thematicModulesAccordion");
  if (!container || !window.PCED_DATA) return;

  container.innerHTML = PCED_DATA.thematicModules.map(mod => `
    <div class="card-glass" style="margin-bottom:12px; padding:18px;">
      <details style="cursor:pointer;">
        <summary style="display:flex; flex-wrap:wrap; gap:8px 12px; justify-content:space-between; align-items:center; outline:none;">
          <div style="display:flex; align-items:center; gap:12px;">
            <div style="width:36px; height:36px; border-radius:var(--radius-sm); background:rgba(245, 158, 11, 0.12); border:1px solid rgba(245, 158, 11, 0.3); display:flex; align-items:center; justify-content:center; color:var(--color-primary-light);">
              ⚙️
            </div>
            <div>
              <h4 style="color:#ffffff; font-size:1rem; font-family:var(--font-display);">${mod.titulo}</h4>
              <p style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${mod.resumo}</p>
            </div>
          </div>
          <span style="color:var(--color-primary-light); font-size:0.85rem; font-family:var(--font-mono);">Expandir ▾</span>
        </summary>
        <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border-subtle);">
          <h5 style="color:var(--color-cyan-light); font-size:0.82rem; margin-bottom:8px; text-transform:uppercase; letter-spacing:0.05em;">
            Tópicos e Aplicação Prática no Campo Escola:
          </h5>
          <ul style="padding-left:20px; font-size:0.82rem; color:#cbd5e1; line-height:1.6;">
            ${mod.topicos.map(top => `<li>${top}</li>`).join("")}
          </ul>
        </div>
      </details>
    </div>
  `).join("");
}

/**
 * Renderiza Ritos Regulatórios ANP
 */
function renderRegulatoryMilestones() {
  const timeline = document.getElementById("regulatoryTimelineContainer");
  if (!timeline || !window.PCED_DATA) return;

  timeline.innerHTML = PCED_DATA.regulatoryMilestones.map((milestone, idx) => `
    <div class="card-glass" style="margin-bottom:16px; position:relative;">
      <div style="display:flex; flex-wrap:wrap; gap:8px 16px; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="width:30px; height:30px; border-radius:var(--radius-full); background:var(--color-primary); color:#0a0e17; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.85rem;">
            ${idx + 1}
          </div>
          <div>
            <span class="badge badge-opc" style="margin-bottom:2px;">${milestone.fase}</span>
            <h4 style="color:#ffffff; font-size:1.05rem;">${milestone.titulo}</h4>
          </div>
        </div>
        <div style="text-align:right;">
          <span style="font-size:0.75rem; color:var(--color-primary-light); font-family:var(--font-mono); font-weight:600;">
            Prazo Médio: ${milestone.prazoMedio}
          </span>
          <div style="font-size:0.7rem; color:var(--text-dim);">${milestone.orgao}</div>
        </div>
      </div>
      <p style="font-size:0.82rem; color:#cbd5e1; line-height:1.5; margin-bottom:12px;">
        ${milestone.descricao}
      </p>
      <div style="display:flex; flex-wrap:wrap; gap:6px;">
        ${milestone.entregaveis.map(ent => `
          <span class="badge badge-method">📋 ${ent}</span>
        `).join("")}
      </div>
    </div>
  `).join("");
}

/**
 * Renderiza Mercado de Demandas e Colaboração
 */
function renderCollaborationDemands() {
  const container = document.getElementById("demandsListContainer");
  if (!container || !window.PCED_DATA) return;

  container.innerHTML = PCED_DATA.collaborationDemands.map(dem => `
    <div class="card-glass" style="margin-bottom:16px; border-left:4px solid var(--color-cyan);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px;">
        <div>
          <span class="badge badge-transition" style="margin-bottom:4px;">${dem.categoria}</span>
          <h4 style="color:#ffffff; font-size:1.05rem;">${dem.titulo}</h4>
          <p style="font-size:0.75rem; color:var(--text-dim);">Postado por: ${dem.autor}</p>
        </div>
        <span class="badge badge-oil">${dem.status}</span>
      </div>
      <p style="font-size:0.82rem; color:#cbd5e1; line-height:1.5; margin-bottom:12px;">
        ${dem.descricao}
      </p>
      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px;">
        <span style="font-size:0.75rem; color:var(--text-muted);">
          💬 ${dem.interessados} grupos interessados
        </span>
        <button class="btn btn-outline btn-sm" onclick="alert('Manifestação de interesse enviada!')">
          Manifestar Interesse
        </button>
      </div>
    </div>
  `).join("");
}
