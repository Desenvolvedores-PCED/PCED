/**
 * Funções puras de texto usadas por mais de um componente.
 */

/**
 * Iniciais de um nome, ignorando títulos como "Prof.", "Dra." ou "M.Sc.".
 * @example initials("Prof. Dr. Ricardo Albuquerque") // "RA"
 */
export function initials(name: string): string {
  const words = String(name)
    .split(/[\s,]+/)
    .filter((w) => /^\p{L}/u.test(w) && !w.includes("."));
  if (words.length === 1) return (words[0] ?? "").slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Primeiro nome (para caber no botão do cabeçalho). */
export function firstName(fullName: string): string {
  return String(fullName).trim().split(/\s+/)[0] || String(fullName);
}
