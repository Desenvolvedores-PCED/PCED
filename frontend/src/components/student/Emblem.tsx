/**
 * Emblema de conquista: um hexágono com a meta do nível (ex.: "7" dias, "50%"), na cor do
 * nível alcançado (bronze → prata → ouro → platina → máximo). Desenhado em SVG, sem emoji,
 * e sem estilo inline (as cores vêm de classes, por causa da CSP).
 */

const HEXAGON = "M20 2 L37 11.5 L37 32.5 L20 42 L3 32.5 L3 11.5 Z";

interface EmblemProps {
  /** Texto do emblema. */
  label: string;
  /** Nível alcançado (1 a 5); 0 = ainda bloqueado. */
  level: number;
  size?: "sm" | "lg";
  /** Nome acessível (ex.: "Sequência de dias: Semana completa"). */
  title: string;
}

export function Emblem({ label, level, size = "lg", title }: EmblemProps) {
  const tone = level > 0 ? `emblem-l${Math.min(level, 5)}` : "emblem-locked";
  return (
    <svg className={`emblem emblem-${size} ${tone}`} viewBox="0 0 40 44" role="img" aria-label={title}>
      <title>{title}</title>
      <path className="emblem-shape" d={HEXAGON} />
      <path className="emblem-inner" d={HEXAGON} transform="translate(4.5 4.95) scale(0.775)" />
      <text className="emblem-text" x="20" y="23" textAnchor="middle" dominantBaseline="middle">
        {label}
      </text>
    </svg>
  );
}
