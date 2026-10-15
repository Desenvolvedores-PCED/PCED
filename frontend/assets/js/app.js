/**
 * PORTAL CAMPO ESCOLA DIGITAL (PCED) - MAIN APPLICATION ORCHESTRATOR
 * Renderizadores das seções alimentadas pela API do back-end Django
 */

import { expressInterest } from "./api.js";

/**
 * Navegação suave em links de âncoras da página PCED
 */
export function setupSmoothScrollNav() {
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
 * Renderiza os 11 Eixos Temáticos Transversais
 */
export function renderThematicModules(data) {
  const container = document.getElementById("thematicModulesAccordion");
  if (!container) return;

  container.innerHTML = data.thematicModules.map(mod => `
    <div class="card-glass" style="margin-bottom:12px; padding:18px;">
      <details style="cursor:pointer;">
        <summary style="display:flex; flex-wrap:wrap; gap:8px 12px; justify-content:space-between; align-items:center; outline:none;">
          <div style="display:flex; align-items:center; gap:12px;">
            <div style="width:36px; height:36px; border-radius:var(--radius-sm); background:rgba(245, 158, 11, 0.12); border:1px solid rgba(245, 158, 11, 0.3); display:flex; align-items:center; justify-content:center; color:var(--color-primary-light);">
              ⚙️
            </div>
            <div>
              <h4 style="color:var(--text-strong); font-size:1rem; font-family:var(--font-display);">${mod.titulo}</h4>
              <p style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${mod.resumo}</p>
            </div>
          </div>
          <span style="color:var(--color-primary-light); font-size:0.85rem; font-family:var(--font-mono);">Expandir ▾</span>
        </summary>
        <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border-subtle);">
          <h5 style="color:var(--color-cyan-light); font-size:0.82rem; margin-bottom:8px; text-transform:uppercase; letter-spacing:0.05em;">
            Tópicos e Aplicação Prática no Campo Escola:
          </h5>
          <ul style="padding-left:20px; font-size:0.82rem; color:var(--text-soft); line-height:1.6;">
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
export function renderRegulatoryMilestones(data) {
  const timeline = document.getElementById("regulatoryTimelineContainer");
  if (!timeline) return;

  timeline.innerHTML = data.regulatoryMilestones.map((milestone, idx) => `
    <div class="card-glass" style="margin-bottom:16px; position:relative;">
      <div style="display:flex; flex-wrap:wrap; gap:8px 16px; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <div style="width:30px; height:30px; border-radius:var(--radius-full); background:var(--color-primary); color:#0a0e17; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.85rem;">
            ${idx + 1}
          </div>
          <div>
            <span class="badge badge-opc" style="margin-bottom:2px;">${milestone.fase}</span>
            <h4 style="color:var(--text-strong); font-size:1.05rem;">${milestone.titulo}</h4>
          </div>
        </div>
        <div style="text-align:right;">
          <span style="font-size:0.75rem; color:var(--color-primary-light); font-family:var(--font-mono); font-weight:600;">
            Prazo Médio: ${milestone.prazoMedio}
          </span>
          <div style="font-size:0.7rem; color:var(--text-dim);">${milestone.orgao}</div>
        </div>
      </div>
      <p style="font-size:0.82rem; color:var(--text-soft); line-height:1.5; margin-bottom:12px;">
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
export function renderCollaborationDemands(data) {
  const container = document.getElementById("demandsListContainer");
  if (!container) return;

  container.innerHTML = data.collaborationDemands.map(dem => `
    <div class="card-glass" style="margin-bottom:16px; border-left:4px solid var(--color-cyan);">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:6px;">
        <div>
          <span class="badge badge-transition" style="margin-bottom:4px;">${dem.categoria}</span>
          <h4 style="color:var(--text-strong); font-size:1.05rem;">${dem.titulo}</h4>
          <p style="font-size:0.75rem; color:var(--text-dim);">Postado por: ${dem.autor}</p>
        </div>
        <span class="badge badge-oil">${dem.status}</span>
      </div>
      <p style="font-size:0.82rem; color:var(--text-soft); line-height:1.5; margin-bottom:12px;">
        ${dem.descricao}
      </p>
      <div style="display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border-subtle); padding-top:10px;">
        <span style="font-size:0.75rem; color:var(--text-muted);">
          💬 <span data-interest-count>${dem.interessados}</span> grupos interessados
        </span>
        <button class="btn btn-outline btn-sm" data-demand-id="${dem.id}">
          Manifestar Interesse
        </button>
      </div>
    </div>
  `).join("");

  container.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-demand-id]");
    if (!btn || btn.disabled) return;

    btn.disabled = true;
    try {
      const result = await expressInterest(btn.dataset.demandId);
      const card = btn.closest(".card-glass");
      const counter = card && card.querySelector("[data-interest-count]");
      if (counter) counter.textContent = result.interessados;
      btn.textContent = "Interesse Registrado ✔";
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      alert("Não foi possível registrar o interesse agora. Tente novamente.");
    }
  });
}
