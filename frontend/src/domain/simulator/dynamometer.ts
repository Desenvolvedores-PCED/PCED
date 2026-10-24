/**
 * Curva da carta dinamométrica de superfície (lógica pura): carga na haste em cada ponto do
 * ciclo da manivela, conforme o cenário de falha injetado.
 */

import type { Scenario } from "./assets";

export interface RodLoads {
  /** Carga máxima na haste polida (lbs). */
  pprl: number;
  /** Carga mínima na haste polida (lbs). */
  mprl: number;
}

export interface DynamometerSample {
  /** Posição no curso: 0 = ponto morto inferior, 1 = superior. */
  position: number;
  /** Carga na haste (lbs). */
  load: number;
}

/** Carga teórica na haste num ponto do ciclo (crankAngle em radianos). */
export function dynamometerSample(
  crankAngle: number,
  scenario: Scenario,
  { pprl, mprl }: RodLoads,
): DynamometerSample {
  const position = (Math.sin(crankAngle - Math.PI / 2) + 1) / 2;
  const isUpstroke = Math.cos(crankAngle - Math.PI / 2) > 0;
  let load = 0;

  if (scenario === "normal") {
    // Curso ascendente carrega o fluido; o descendente alivia
    load = isUpstroke
      ? mprl + (pprl - mprl) * Math.sin(position * Math.PI * 0.85 + 0.15)
      : mprl + (pprl - mprl) * 0.18 * Math.sin(position * Math.PI);
  } else if (scenario === "gas_pound") {
    // Gás livre na bomba atrasa a tomada de carga no curso ascendente
    if (isUpstroke) {
      load = position < 0.45 ? mprl + 600 : mprl + (pprl - mprl) * Math.sin((position - 0.4) * Math.PI);
    } else {
      load = mprl + 400;
    }
  } else if (scenario === "parted_rod") {
    // Haste partida: só o peso morto do trecho superior
    load = 2150 + Math.sin(position * Math.PI) * 150;
  }
  // Outros cenários (ex.: batida de fluido) ainda não têm modelo: carga 0
  return { position, load };
}
