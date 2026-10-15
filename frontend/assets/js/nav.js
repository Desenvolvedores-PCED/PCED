/**
 * Cabeçalho responsivo: escolhe o modo que cabe na largura atual
 * (completo ou recolhido em menu) e controla o menu recolhido.
 *
 * Com `mobileQuery`, o menu só recolhe quando a media query casa
 * (ex.: celulares) e as abas ficam sempre lado a lado nas demais larguras.
 */
export function initHeaderNav({ mobileQuery } = {}) {
  const header = document.querySelector(".site-header");
  const inner = header && header.querySelector(".header-inner");
  const toggle = header && header.querySelector(".nav-toggle");
  const collapse = header && header.querySelector(".header-collapse");
  if (!inner || !toggle || !collapse) return;

  const setOpen = (open) => {
    header.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  };

  const overflows = () => inner.scrollWidth > inner.clientWidth + 1;

  const fitHeader = () => {
    header.classList.remove("nav-compact");
    if (!overflows()) return setOpen(false);
    header.classList.add("nav-compact");
  };

  if (mobileQuery) {
    const mq = window.matchMedia(mobileQuery);
    const applyQuery = () => {
      header.classList.toggle("nav-compact", mq.matches);
      if (!mq.matches) setOpen(false);
    };
    mq.addEventListener("change", applyQuery);
    applyQuery();
  } else {
    let frame = 0;
    window.addEventListener("resize", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitHeader);
    });
    fitHeader();
    if (document.fonts) document.fonts.ready.then(fitHeader);
  }

  toggle.addEventListener("click", () => setOpen(!header.classList.contains("nav-open")));

  // Fecha ao escolher um link ou ação do menu
  collapse.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) setOpen(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });

  document.addEventListener("click", (e) => {
    if (!header.contains(e.target)) setOpen(false);
  });
}

/* --------------------------------------------------------------------------
   Aba ativa conforme a seção visível
   -------------------------------------------------------------------------- */
export function initScrollSpy() {
  const links = [...document.querySelectorAll(".primary-nav-link[href^='#']")];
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
  // Antes da primeira seção (ex.: carrossel da landing) nenhuma aba fica ativa.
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
