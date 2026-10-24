"use client";

/**
 * Animação de entrada ao rolar: elementos com a classe .reveal aparecem suavemente quando
 * entram na tela. Montado uma vez por página (não desenha nada).
 *
 * Não faz nada se o usuário pediu menos movimento ou se o navegador não tiver
 * IntersectionObserver: os elementos ficam visíveis normalmente (o CSS só esconde .reveal
 * quando o <html> tem a classe .reveal-ready).
 */

import { useEffect } from "react";

import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

export function RevealOnScroll() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    root.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
    );
    document.querySelectorAll(".reveal:not(.is-visible)").forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      root.classList.remove("reveal-ready");
    };
  }, [reducedMotion]);

  return null;
}
