"use client";

/**
 * Carrossel em looping do topo da landing page.
 *
 * - Avança sozinho e volta ao primeiro slide depois do último;
 * - pausa ao passar o mouse, ao focar com teclado e quando a aba fica oculta (e retoma de
 *   onde parou, junto com a barra de progresso do ponto);
 * - botão de pausar/retomar (para quem precisa de mais tempo de leitura);
 * - setas, pontos, teclas ← → e gesto de arrastar no celular;
 * - com "reduzir movimento" ativado no sistema, não avança sozinho;
 * - slides fora de vista ficam `inert` (fora do foco e dos leitores de tela).
 */

/* eslint-disable @next/next/no-img-element -- next/image usa estilo inline, bloqueado pela CSP */

import Link from "next/link";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";

import { useCssVars } from "@/hooks/useCssVars";
import { usePrefersReducedMotion } from "@/hooks/useMediaQuery";

interface Slide {
  image: string;
  /** Texto alternativo; sem ele a imagem é decorativa. */
  alt?: string;
  eyebrow: string;
  title: string;
  text: string;
  actions: { href: string; label: string; ghost?: boolean }[];
}

const SLIDES: Slide[] = [
  {
    image: "/assets/images/hero_reconcavo.jpg",
    eyebrow: "Bacia do Recôncavo • Salvador, Bahia",
    title: "Campo Escola Digital",
    text: "Pesquisa, formação e inovação para prolongar a vida dos campos maduros terrestres e acelerar a transição energética.",
    actions: [
      { href: "/plataforma", label: "Explorar a plataforma" },
      { href: "#sobre", label: "Conheça o projeto", ghost: true },
    ],
  },
  {
    image: "/assets/images/pced_flow_mockup.jpg",
    eyebrow: "Mapa SIG interativo",
    title: "Todos os campos da bacia em um só mapa",
    text: "Filtre por fluido e método de elevação e abra dados do BI da ANP, acervo científico e entrevistas de cada campo.",
    actions: [{ href: "/plataforma#mapa-bacia", label: "Abrir o mapa" }],
  },
  {
    image: "/assets/images/quiambina_field.jpg",
    eyebrow: "Simulador RV • Bombeio Mecânico",
    title: "Treine com bombeio mecânico em 3D",
    text: "Ajuste SPM e curso, acompanhe a carta dinamométrica ao vivo e injete falhas operacionais sem nenhum risco.",
    actions: [{ href: "/simulador?campo=quiambina", label: "Abrir simulador" }],
  },
  {
    image: "/assets/images/fazenda_mamoeiro.jpg",
    eyebrow: "Simulador RV • Estação de Gás",
    title: "Uma estação de gás natural na palma da mão",
    text: "Manifold, separadores e compressores modelados para formação técnica e análise de cenários.",
    actions: [{ href: "/simulador?campo=mamoeiro", label: "Visitar a estação" }],
  },
  {
    image: "/assets/images/team_research.jpg",
    alt: "Laboratório de Pesquisa e Gêmeos Digitais Onshore no SENAI CIMATEC",
    eyebrow: "SENAI CIMATEC • Inovação e Pesquisa Onshore",
    title: "Tecnologia e ciência aplicada na Bahia",
    text: "Uma iniciativa de George Camara, docente do SENAI CIMATEC, que une docentes, pesquisadores e estudantes a operadoras de campos terrestres e reguladores.",
    actions: [{ href: "#equipe", label: "Conhecer a equipe" }],
  },
];

const SWIPE_MIN_PX = 50;

export function HeroCarousel({ interval = 6000 }: { interval?: number }) {
  const rootRef = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0); // muda a cada novo slide: reinicia a barra de progresso
  const [stoppedByUser, setStoppedByUser] = useState(false);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const reducedMotion = usePrefersReducedMotion();

  // Tempo restante do slide atual (para retomar de onde parou) e pedido de recomeçar do zero
  const remainingRef = useRef<number | null>(null);
  const restartRef = useRef(false);
  const swipeStart = useRef({ x: 0, y: 0 });

  useCssVars(rootRef, { "--carousel-interval": `${interval}ms` });

  const total = SLIDES.length;
  const paused = hoverOrFocus || tabHidden;
  const stopped = stoppedByUser || reducedMotion;
  const running = !stopped && !paused;

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Timer do avanço automático
  useEffect(() => {
    if (!running) return;
    const delay = restartRef.current ? interval : (remainingRef.current ?? interval);
    restartRef.current = false;
    const startedAt = performance.now();
    let fired = false;
    const timer = window.setTimeout(() => {
      fired = true;
      remainingRef.current = null;
      setIndex((i) => (i + 1) % total);
      setCycle((c) => c + 1);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      // Pausou no meio: guarda o tempo que faltava (a barra de progresso também para no CSS)
      if (!fired) remainingRef.current = Math.max(0, delay - (performance.now() - startedAt));
    };
  }, [running, index, cycle, interval, total]);

  /** Vai para um slide (com volta circular) e recomeça o tempo dele. */
  const goTo = (target: number) => {
    const next = ((target % total) + total) % total;
    restartRef.current = true;
    remainingRef.current = null;
    setIndex(next);
    setCycle((c) => c + 1);
    // Só anuncia trocas feitas pelo usuário com o carrossel parado (não interrompe o autoplay)
    if (stopped) setAnnouncement(`Slide ${next + 1} de ${total}: ${SLIDES[next]?.title ?? ""}`);
  };

  const togglePlayback = () => {
    if (stoppedByUser) {
      restartRef.current = true;
      remainingRef.current = null;
      setCycle((c) => c + 1);
    }
    setStoppedByUser(!stoppedByUser);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      goTo(index + (e.key === "ArrowRight" ? 1 : -1));
    }
  };

  // Arrastar para os lados no toque (só conta se o gesto for mais horizontal que vertical)
  const onPointerDown = (e: PointerEvent) => (swipeStart.current = { x: e.clientX, y: e.clientY });
  const onPointerUp = (e: PointerEvent) => {
    const dx = e.clientX - swipeStart.current.x;
    const dy = e.clientY - swipeStart.current.y;
    if (Math.abs(dx) > SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) goTo(index + (dx < 0 ? 1 : -1));
  };

  const classes = ["hero-carousel", stopped && "is-stopped", paused && !stopped && "is-paused"]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      ref={rootRef}
      id="inicio"
      className={classes}
      aria-roledescription="carrossel"
      aria-label="Destaques do Campo Escola Digital"
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHoverOrFocus(true)}
      onMouseLeave={() => setHoverOrFocus(false)}
      onFocus={() => setHoverOrFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHoverOrFocus(false);
      }}
    >
      <div className="carousel-viewport" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {SLIDES.map((slide, i) => {
          const active = i === index;
          const Title = i === 0 ? "h1" : "h2";
          return (
            <article
              key={slide.title}
              className={`carousel-slide${active ? " is-active" : ""}`}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} de ${total}`}
              aria-hidden={!active}
              inert={!active}
            >
              <img
                className="carousel-media"
                src={slide.image}
                alt={slide.alt ?? ""}
                decoding="async"
                fetchPriority={i === 0 ? "high" : undefined}
              />
              <div className="carousel-content container">
                <span className="carousel-eyebrow">{slide.eyebrow}</span>
                <Title className="carousel-title">{slide.title}</Title>
                <p className="carousel-text">{slide.text}</p>
                <div className="carousel-actions">
                  {slide.actions.map((action) =>
                    action.href.startsWith("#") ? (
                      <a
                        key={action.href}
                        href={action.href}
                        className={`btn ${action.ghost ? "btn-ghost" : "btn-primary"} btn-lg`}
                      >
                        {action.label}
                      </a>
                    ) : (
                      <Link key={action.href} href={action.href} className="btn btn-primary btn-lg">
                        {action.label}
                      </Link>
                    ),
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="carousel-controls container">
        <div className="carousel-dots" role="group" aria-label="Escolher slide">
          {SLIDES.map((slide, i) => (
            <button
              // A chave muda a cada ciclo para recomeçar a animação da barra do ponto ativo
              key={i === index ? `ativo-${cycle}` : `ponto-${i}`}
              type="button"
              className={`carousel-dot${i === index ? " is-active" : ""}`}
              aria-label={`Ir para o slide ${i + 1}`}
              aria-current={i === index}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
        <div className="carousel-buttons">
          <button
            type="button"
            className="carousel-btn"
            aria-label={stopped ? "Retomar carrossel" : "Pausar carrossel"}
            onClick={togglePlayback}
          >
            <svg className="icon-pause" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
            </svg>
            <svg className="icon-play" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
          <button
            type="button"
            className="carousel-btn"
            aria-label="Slide anterior"
            onClick={() => goTo(index - 1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z" />
            </svg>
          </button>
          <button
            type="button"
            className="carousel-btn"
            aria-label="Próximo slide"
            onClick={() => goTo(index + 1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8.6 16.6 10 18l6-6-6-6-1.4 1.4 4.6 4.6z" />
            </svg>
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
