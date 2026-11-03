/**
 * Dados mínimos da API para os testes de componentes (só o que os componentes leem).
 */

import { CRITERIA } from "@/domain/screening/ScreeningModel";
import type { CriterionKey, Field, ScreeningTechnology } from "@/types/api";

/** Texto com HTML: deve aparecer como texto, nunca virar elemento. */
export const XSS = '<img src=x onerror="alert(1)">';

export function makeField(partial: Partial<Field> & Pick<Field, "id">): Field {
  return {
    nome: partial.id,
    tipo: "oleo",
    metodoElevacao: "BM",
    metodoNome: "Bombeio Mecânico",
    operador: "Operadora",
    municipio: "Município",
    status: "Em produção",
    formacoes: "Formação",
    mapX: 100,
    mapY: 100,
    lat: -12.4,
    lng: -38.4,
    anpData: { historicoProducao12m: [10, 12, 11] },
    logistica: {},
    academicPapers: [],
    midia: {},
    rvDisponivel: false,
    rvTipo: "",
    ...partial,
  };
}

const flat = (value: number) =>
  Object.fromEntries(CRITERIA.map(({ key }) => [key, value])) as Record<CriterionKey, number>;

export function makeTechnology(
  partial: Partial<ScreeningTechnology> & Pick<ScreeningTechnology, "id">,
): ScreeningTechnology {
  return {
    nome: partial.id,
    descricao: "",
    tag: "",
    potencialBacia: "",
    cor: "#10b981",
    criteriosBase: flat(70),
    dataGaps: [],
    ...partial,
  };
}

export { flat };
