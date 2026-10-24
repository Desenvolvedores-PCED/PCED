"use client";

/**
 * Switch de modo claro/escuro do cabeçalho. Só cuida da interface: o estado e a
 * persistência ficam no ThemeStore (via hook useTheme).
 */

import { useTheme } from "@/hooks/useTheme";

export function ThemeSwitch() {
  const [theme, toggle] = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className="theme-switch"
      role="switch"
      aria-checked={isDark}
      aria-label="Modo escuro"
      title={isDark ? "Mudar para o modo claro" : "Mudar para o modo escuro"}
      onClick={toggle}
    >
      <span className="theme-switch-icon theme-switch-sun" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
        </svg>
      </span>
      <span className="theme-switch-icon theme-switch-moon" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z" />
        </svg>
      </span>
      <span className="theme-switch-thumb" aria-hidden="true" />
    </button>
  );
}
