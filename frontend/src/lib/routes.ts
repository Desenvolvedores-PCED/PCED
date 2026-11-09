/**
 * Endereços das páginas do site, num lugar só (usados por componentes de servidor e de cliente).
 */

export const ROUTES = {
  home: "/",
  platform: "/plataforma",
  simulator: "/simulador",
  regulatory: "/regulacao",
  studentArea: "/minha-area",
  forum: "/forum",
  challenges: "/desafios",
} as const;

/** Simulador RV já aberto num campo (ex.: /simulador?campo=quiambina). */
export function simulatorUrl(fieldId: string): string {
  return `${ROUTES.simulator}?campo=${encodeURIComponent(fieldId)}`;
}

/** Página de um tópico do fórum. */
export function forumTopicUrl(id: number): string {
  return `${ROUTES.forum}/${id}`;
}

/** Página de uma publicação ou desafio do fórum das empresas. */
export function challengeUrl(id: number): string {
  return `${ROUTES.challenges}/${id}`;
}
