/**
 * Entrada escalonada das grades: cada item da grade aparece um pouco depois do anterior
 * (classes .stagger-N em styles/utilities.css; sem estilo inline, que a CSP bloqueia).
 * Função neutra (nem servidor nem cliente): usada pelos dois tipos de componente.
 */

/** Classes de entrada escalonada para o item `index` de uma grade. */
export function staggerClass(index: number): string {
  const step = Math.min(index, 6);
  return step > 0 ? `reveal stagger-${step}` : "reveal";
}
