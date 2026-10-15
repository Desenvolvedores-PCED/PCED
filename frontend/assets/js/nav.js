/**
 * Cabeçalho responsivo: escolhe o modo que cabe na largura atual
 * (completo, sem ícones ou recolhido em menu) e controla o menu recolhido.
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
    header.classList.remove("nav-tight", "nav-compact");
    if (!overflows()) return setOpen(false);
    header.classList.add("nav-tight");
    if (!overflows()) return setOpen(false);
    header.classList.replace("nav-tight", "nav-compact");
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
