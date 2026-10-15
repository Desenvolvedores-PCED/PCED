/**
 * Comportamentos e seções dinâmicas da landing page do Campo Escola Digital.
 */

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

/** Iniciais de um nome, ignorando títulos como "Prof.", "Dra." ou "M.Sc.". */
function initials(name) {
  const words = String(name).split(/[\s,]+/).filter(w => /^[\p{L}]/u.test(w) && !w.includes("."));
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words.slice(0, 2).map(w => w[0]).join("").toUpperCase();
}

/* --------------------------------------------------------------------------
   Cabeçalho: ganha fundo ao rolar e destaca a aba da seção visível
   -------------------------------------------------------------------------- */
export function initHeaderScrollState() {
  const header = document.querySelector(".landing-header");
  if (!header) return;
  const update = () => header.classList.toggle("is-scrolled", window.scrollY > 24);
  window.addEventListener("scroll", update, { passive: true });
  update();
}

export function initScrollSpy() {
  const links = [...document.querySelectorAll(".landing-nav-link[href^='#']")];
  const sections = links
    .map(link => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  const setActive = (id) => {
    links.forEach(link => {
      const active = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  // Ativa a última seção cujo topo já passou de 40% da tela; no fim da
  // página, a última seção (curta demais para chegar a essa linha).
  // No topo (carrossel) nenhuma aba fica ativa.
  let frame = 0;
  const update = () => {
    frame = 0;
    const line = window.innerHeight * 0.4;
    let current = null;
    sections.forEach(section => {
      if (section.getBoundingClientRect().top <= line) current = section.id;
    });
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom && sections.length) current = sections[sections.length - 1].id;
    setActive(current);
  };

  window.addEventListener("scroll", () => {
    if (!frame) frame = requestAnimationFrame(update);
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
}

/* --------------------------------------------------------------------------
   Animação de entrada ao rolar
   -------------------------------------------------------------------------- */
let revealObserver = null;

export function initReveal() {
  if (reducedMotion() || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("reveal-ready");
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.1 });
  observeReveal(document);
}

function observeReveal(scope) {
  if (!revealObserver) return;
  scope.querySelectorAll(".reveal:not(.is-visible)").forEach(el => revealObserver.observe(el));
}

/** Escalona a entrada dos cartões de uma grade, um após o outro. */
function staggerChildren(container) {
  [...container.children].forEach((child, i) => {
    child.classList.add("reveal");
    child.style.transitionDelay = `${Math.min(i, 6) * 70}ms`;
  });
  observeReveal(container);
}

/* --------------------------------------------------------------------------
   Números (contagem animada quando aparecem na tela)
   -------------------------------------------------------------------------- */
export function renderStats(data) {
  const papers = data.fields.reduce((sum, f) => sum + (f.academicPapers || []).length, 0);
  const values = {
    fields: data.fields.length,
    modules: data.thematicModules.length,
    papers,
    partners: data.sponsors.length,
  };

  const els = [...document.querySelectorAll("[data-stat]")];
  const animate = (el) => {
    const target = values[el.dataset.stat] ?? 0;
    if (reducedMotion()) {
      el.textContent = target;
      return;
    }
    const duration = 1200;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased);
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      animate(entry.target);
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.6 });
  els.forEach(el => observer.observe(el));
}

/* --------------------------------------------------------------------------
   Equipe
   -------------------------------------------------------------------------- */
export function renderTeam(data) {
  const grid = document.getElementById("researchTeamGrid");
  if (!grid) return;

  grid.innerHTML = data.researchTeam.length
    ? data.researchTeam.map(member => `
      <article class="team-card">
        <div class="team-card-head">
          <div class="team-avatar" aria-hidden="true">${escapeHtml(initials(member.nome))}</div>
          <div>
            <h3>${escapeHtml(member.nome)}</h3>
            <div class="team-role">${escapeHtml(member.cargo)}</div>
          </div>
        </div>
        <p class="team-bio">${escapeHtml(member.bio)}</p>
        <div class="team-meta">
          <span>${escapeHtml(member.instituicao)}</span>
          <span class="badge badge-method">${escapeHtml(member.area)}</span>
        </div>
      </article>
    `).join("")
    : `<p class="empty-state">A equipe ainda não foi cadastrada.</p>`;

  grid.removeAttribute("aria-busy");
  staggerChildren(grid);
}

/* --------------------------------------------------------------------------
   Publicações: os trabalhos mais recentes do acervo de todos os campos
   -------------------------------------------------------------------------- */
export function renderPublications(data, limit = 3) {
  const list = document.getElementById("publicationsList");
  if (!list) return;

  const papers = data.fields
    .flatMap(field => (field.academicPapers || []).map(paper => ({ ...paper, campo: field.nome })))
    .sort((a, b) => b.ano - a.ano)
    .slice(0, limit);

  list.innerHTML = papers.length
    ? papers.map(paper => `
      <article class="publication-card">
        <div class="publication-top">
          <span class="badge badge-gas">${escapeHtml(paper.tipo)}</span>
          <span class="publication-year">${escapeHtml(paper.ano)}</span>
        </div>
        <h3>${escapeHtml(paper.titulo)}</h3>
        <p>${escapeHtml(paper.resumo)}</p>
        <div class="publication-meta">${escapeHtml(paper.autor)} • ${escapeHtml(paper.campo)}</div>
      </article>
    `).join("")
    : `<p class="empty-state">Nenhuma publicação cadastrada ainda.</p>`;

  list.removeAttribute("aria-busy");
  staggerChildren(list);
}

/* --------------------------------------------------------------------------
   Parceiros: faixa contínua (a lista é duplicada para o looping sem emenda)
   -------------------------------------------------------------------------- */
export function renderPartners(data) {
  const track = document.getElementById("sponsorsRow");
  if (!track) return;

  const chip = (sponsor, hidden) => `
    <li class="partner-chip"${hidden ? ' aria-hidden="true"' : ""}>
      <span class="partner-mark" aria-hidden="true">${escapeHtml(initials(sponsor.nome))}</span>
      <div>
        <div class="partner-name">${escapeHtml(sponsor.nome)}</div>
        <div class="partner-desc">${escapeHtml(sponsor.desc)}</div>
      </div>
    </li>
  `;

  track.innerHTML =
    data.sponsors.map(s => chip(s, false)).join("") +
    data.sponsors.map(s => chip(s, true)).join("");
  track.style.setProperty("--marquee-duration", `${Math.max(20, data.sponsors.length * 7)}s`);
}

/** Substitui os esqueletos de carregamento por uma mensagem se a API falhar. */
export function renderLoadFailure() {
  ["researchTeamGrid", "publicationsList"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = `<p class="empty-state">Conteúdo indisponível no momento.</p>`;
    el.removeAttribute("aria-busy");
  });
}
