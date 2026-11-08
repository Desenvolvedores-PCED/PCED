/**
 * Endereços das páginas do site, num lugar só (usados por componentes de servidor e de cliente).
 */

export const ROUTES = {
  home: "/",
  platform: "/plataforma",
  simulator: "/simulador",
  regulatory: "/regulacao",
  studentArea: "/minha-area",
} as const;

/** Simulador RV já aberto num campo (ex.: /simulador?campo=quiambina). */
export function simulatorUrl(fieldId: string): string {
  return `${ROUTES.simulator}?campo=${encodeURIComponent(fieldId)}`;
}
