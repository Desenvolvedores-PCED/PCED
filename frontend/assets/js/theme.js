/**
 * Modo claro / escuro.
 *
 * O tema inicial é aplicado por um script inline no <head> (antes de pintar a
 * página, sem "piscar"). Aqui ficam o switch, a preferência salva e o
 * acompanhamento do tema do sistema enquanto o usuário não escolher um.
 */

const STORAGE_KEY = "ced-theme";
const THEME_COLORS = { dark: "#0a0e17", light: "#f4f6fa" };

function storedTheme() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function systemTheme() {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function currentTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function applyTheme(theme, { animate = false } = {}) {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (animate && !reduceMotion) {
    root.classList.add("theme-transition");
    window.clearTimeout(applyTheme.timer);
    applyTheme.timer = window.setTimeout(() => root.classList.remove("theme-transition"), 400);
  }

  root.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLORS[theme]);

  document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
    const isDark = theme === "dark";
    btn.setAttribute("aria-checked", String(isDark));
    btn.title = isDark ? "Mudar para o modo claro" : "Mudar para o modo escuro";
  });
}

export function initThemeToggle() {
  applyTheme(currentTheme());

  document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Sem armazenamento (ex.: navegação privada): vale só para esta visita
      }
      applyTheme(next, { animate: true });
    });
  });

  // Enquanto o usuário não escolher, acompanha o tema do sistema
  window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
    if (!storedTheme()) applyTheme(systemTheme(), { animate: true });
  });
}
