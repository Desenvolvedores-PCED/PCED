"use client";

/**
 * Cabeçalho responsivo usado pelas três páginas.
 *
 * - Abas lado a lado; o menu hambúrguer (.nav-compact) aparece só quando `mobileQuery`
 *   casa (celular). Sem `mobileQuery`, recolhe sempre que o conteúdo não couber.
 * - Destaca a aba da seção visível (scroll spy) e, na landing, ganha fundo sólido ao rolar.
 * - Menu recolhido fecha com Escape, clique fora ou ao escolher um link.
 */

import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useScrollSpy } from "@/hooks/useScrollSpy";

import { ThemeSwitch } from "./ThemeSwitch";

export interface NavLink {
  href: `#${string}`;
  label: string;
}

/** Abas lado a lado; hambúrguer só no celular. */
export const MOBILE_QUERY = "(max-width: 768px)";

interface SiteHeaderProps {
  /** Classe extra do <header> (ex.: "landing-header", "platform-header"). */
  variant?: string;
  brand: ReactNode;
  /** Abas das seções da página (âncoras). */
  nav?: readonly NavLink[];
  navLabel?: string;
  /** Botões/links à direita (dentro do menu recolhível). */
  actions?: ReactNode;
  /** Media query que liga o modo hambúrguer; sem ela, recolhe quando não couber. */
  mobileQuery?: string;
  /** Fundo sólido ao rolar (cabeçalho transparente da landing). */
  solidOnScroll?: boolean;
}

export function SiteHeader({
  variant = "",
  brand,
  nav = [],
  navLabel = "Seções da página",
  actions,
  mobileQuery,
  solidOnScroll = false,
}: SiteHeaderProps) {
  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const collapseRef = useRef<HTMLDivElement>(null);
  const [openRequested, setOpen] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isMobile = useMediaQuery(mobileQuery);
  const active = useScrollSpy(nav.map((link) => link.href.slice(1)));
  const compact = mobileQuery ? isMobile : overflowing;
  // O menu só fica aberto no modo compacto: ao sair dele (tela maior), fecha sozinho
  const open = compact && openRequested;

  // Sem mobileQuery: mede se as abas cabem (sem o modo compacto) e recolhe se não couberem
  const fit = useCallback(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const collapse = collapseRef.current;
    if (!header || !inner || !collapse || mobileQuery) return;
    header.classList.remove("nav-compact");
    // Não cabe se a linha transborda ou se o bloco das abas/ações encolheu e o conteúdo vazou
    const overflows =
      inner.scrollWidth > inner.clientWidth + 1 || collapse.scrollWidth > collapse.clientWidth + 1;
    header.classList.toggle("nav-compact", overflows);
    setOverflowing(overflows);
  }, [mobileQuery]);

  useLayoutEffect(() => {
    if (mobileQuery) return;
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };
    fit();
    void document.fonts?.ready.then(fit);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, [fit, mobileQuery]);

  // Escape e clique fora fecham o menu
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [open]);

  useEffect(() => {
    if (!solidOnScroll) return;
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [solidOnScroll]);

  const classes = [
    "site-header",
    variant,
    compact && "nav-compact",
    open && "nav-open",
    solidOnScroll && scrolled && "is-scrolled",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header ref={headerRef} className={classes}>
      <div ref={innerRef} className="container header-inner">
        {brand}
        <ThemeSwitch />
        <button
          className="nav-toggle"
          type="button"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          aria-controls="headerCollapse"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="nav-toggle-bars" />
        </button>

        {/* Escolher um link ou ação dentro do menu fecha o menu */}
        <div
          ref={collapseRef}
          id="headerCollapse"
          className="header-collapse"
          onClick={(e) => (e.target as Element).closest("a, button") && setOpen(false)}
        >
          {nav.length > 0 && (
            <nav className="primary-nav" aria-label={navLabel}>
              {nav.map((link) => {
                const isActive = active === link.href.slice(1);
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    className={`primary-nav-link${isActive ? " is-active" : ""}`}
                    aria-current={isActive ? "location" : undefined}
                  >
                    {link.label}
                  </a>
                );
              })}
            </nav>
          )}
          {actions && <div className="header-actions">{actions}</div>}
        </div>
      </div>
    </header>
  );
}
