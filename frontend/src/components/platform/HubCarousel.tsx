"use client";

/**
 * Carrossel das "Frentes Tecnológicas & Ferramentas da Plataforma".
 *
 * Trilho horizontal com rolagem nativa e encaixe (scroll-snap): funciona com toque, trackpad e
 * Shift + roda do mouse. As setas avançam um cartão por vez e os pontos levam direto a um cartão.
 * Não avança sozinho: os cartões são links de navegação e precisam de tempo de leitura.
 */

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

export interface HubItem {
  href: string;
  icon: string;
  title: string;
  desc: string;
}

export function HubCarousel({ items, label }: { items: HubItem[]; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const reducedMotion = usePrefersReducedMotion();
  // Cartão para onde uma rolagem suave está indo: cliques seguidos nas setas partem dele
  const targetRef = useRef<number | null>(null);

  /** Atualiza setas e ponto ativo a partir da posição de rolagem. */
  const sync = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setCanPrev(track.scrollLeft > 4);
    setCanNext(track.scrollLeft < max - 4);
    const cards = Array.from(track.children) as HTMLElement[];
    const left = track.scrollLeft + track.offsetLeft;
    let nearest = 0;
    cards.forEach((card, i) => {
      const best = cards[nearest];
      if (best && Math.abs(card.offsetLeft - left) < Math.abs(best.offsetLeft - left)) nearest = i;
    });
    // No fim do trilho os últimos cartões não chegam à borda esquerda: marca o último
    const current = track.scrollLeft >= max - 4 ? cards.length - 1 : nearest;
    if (current === targetRef.current) targetRef.current = null;
    setActive(current);
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);

  const scrollToCard = (i: number) => {
    const track = trackRef.current;
    const card = track?.children[i] as HTMLElement | undefined;
    if (!track || !card) return;
    targetRef.current = i;
    track.scrollTo({
      left: card.offsetLeft - track.offsetLeft,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const step = (dir: 1 | -1) => {
    const from = targetRef.current ?? active;
    scrollToCard(Math.max(0, Math.min(items.length - 1, from + dir)));
  };

  return (
    <div className="hub-carousel" role="region" aria-roledescription="carrossel" aria-label={label}>
      <button
        type="button"
        className="hub-carousel-btn hub-carousel-prev"
        aria-label="Frente anterior"
        disabled={!canPrev}
        onClick={() => step(-1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z" />
        </svg>
      </button>

      <div ref={trackRef} className="hub-carousel-track" onScroll={sync}>
        {items.map((item, i) => (
          <Link
            key={item.title}
            href={item.href}
            className="platform-hub-card hub-carousel-card"
            aria-label={`${item.title} (${i + 1} de ${items.length})`}
          >
            <span className="platform-hub-icon" aria-hidden="true">
              {item.icon}
            </span>
            <h3 className="platform-hub-title">{item.title}</h3>
            <p className="platform-hub-desc">{item.desc}</p>
            <span className="platform-hub-link">Explorar frente →</span>
          </Link>
        ))}
      </div>

      <button
        type="button"
        className="hub-carousel-btn hub-carousel-next"
        aria-label="Próxima frente"
        disabled={!canNext}
        onClick={() => step(1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z" />
        </svg>
      </button>

      <div className="hub-carousel-dots" role="group" aria-label="Escolher frente">
        {items.map((item, i) => (
          <button
            key={item.title}
            type="button"
            className={`hub-carousel-dot${i === active ? " is-active" : ""}`}
            aria-label={`Ir para ${item.title}`}
            aria-current={i === active}
            onClick={() => scrollToCard(i)}
          />
        ))}
      </div>
    </div>
  );
}
