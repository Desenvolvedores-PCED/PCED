/**
 * Funções puras de texto usadas por mais de um componente.
 */

/**
 * Iniciais de um nome, ignorando títulos como "Prof.", "Dra." ou "M.Sc.".
 * @example initials("Prof. Dr. Ricardo Albuquerque") // "RA"
 * @param {string} name
 * @returns {string}
 */
export function initials(name) {
  const words = String(name)
    .split(/[\s,]+/)
    .filter((w) => /^[\p{L}]/u.test(w) && !w.includes("."));
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Primeiro nome (para caber no botão do cabeçalho).
 * @param {string} fullName
 * @returns {string}
 */
export function firstName(fullName) {
  return String(fullName).trim().split(/\s+/)[0] || String(fullName);
}
