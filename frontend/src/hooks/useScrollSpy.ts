"use client";

/**
 * Qual seção da página está visível (para destacar a aba correspondente no cabeçalho).
 *
 * Regra: fica ativa a última seção cujo topo já passou de 40% da altura da tela; no fim da
 * página, a última seção (às vezes curta demais para chegar a essa linha). Antes da primeira
 * seção (ex.: carrossel da landing), nenhuma.
 */

import { useEffect, useState } from "react";

export function useScrollSpy(sectionIds: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = sectionIds.join("|");

  useEffect(() => {
    const ids = key ? key.split("|") : [];
    let frame = 0;

    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.4;
      const sections = ids
        .map((id) => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null);
      let current: string | null = null;
      sections.forEach((section) => {
        if (section.getBoundingClientRect().top <= line) current = section.id;
      });
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom && sections.length) current = sections[sections.length - 1]?.id ?? current;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
    };
  }, [key]);

  return active;
}
