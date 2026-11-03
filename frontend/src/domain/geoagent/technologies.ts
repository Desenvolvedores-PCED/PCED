/**
 * Tecnologias subterrâneas (UT) avaliadas pelo Agente Geológico.
 *
 * As regras Go/No-Go de Geologia (transcritas da planilha aplicacao_ut.xlsx, Câmara &
 * Gálvez-Martos, 2022) ficam no back-end, em backend/apps/geoagent/regras.py, junto com os
 * critérios em texto e as notas de auditoria que a API devolve ao painel.
 */

export type TechnologyId = "eor_co2" | "ccs" | "caes" | "usg_ng" | "usg_h2" | "usg_p2g";

/** Nota de um parâmetro: 1 (atende), 0,5 (parcial) ou 0 (descarta). */
export type Score = 0 | 0.5 | 1;

/** Nota máxima de geologia (12 parâmetros × 1). */
export const MAX_SCORE = 12;
