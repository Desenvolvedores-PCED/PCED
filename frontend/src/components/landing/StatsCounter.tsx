"use client";

/**
 * Números da landing: campos, módulos, publicações, usuários e parceiros. A contagem anima de 0 até o
 * valor quando o número aparece na tela (ou mostra direto, com "reduzir movimento").
 */

import { useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";
import type { Stats } from "@/domain/content/stats";

const DURATION_MS = 1200;

const LABELS: { key: keyof Stats; label: string }[] = [
  { key: "fields", label: "campos mapeados" },
  { key: "modules", label: "módulos de formação" },
  { key: "papers", label: "trabalhos no acervo" },
  { key: "users", label: "usuários cadastrados" },
  { key: "partners", label: "parceiros & fomento" },
];

/** Um número que conta até `target` com desaceleração no fim (ease-out cúbico). */
function AnimatedNumber({ target }: { target: number | null }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState<number | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    // Com movimento reduzido o número aparece direto (ver `shown`), sem animação
    if (target === null || !el || reducedMotion) return;
    let frame = 0;
    if (!("IntersectionObserver" in window)) {
      // Navegador sem IntersectionObserver: mostra o valor final no próximo quadro
      frame = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / DURATION_MS);
          setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [target, reducedMotion]);

  // Igual no servidor e na hidratação ("—"); depois, o valor animado (ou direto, sem animação)
  const shown = reducedMotion ? target : value;
  return (
    <span ref={ref} className="stat-number">
      {shown ?? "—"}
    </span>
  );
}

export function StatsCounter({ stats }: { stats: Stats | null }) {
  return (
    <section className="stats-band" aria-label="O Campo Escola Digital em números">
      <div className="container stats-grid">
        {LABELS.map(({ key, label }) => (
          <div key={key} className="stat-item reveal">
            <AnimatedNumber target={stats ? stats[key] : null} />
            <span className="stat-label">{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
