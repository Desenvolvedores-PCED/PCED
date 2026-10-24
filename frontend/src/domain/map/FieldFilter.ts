/**
 * Filtro dos campos do mapa (lógica pura, sem DOM).
 *
 * Dois critérios combinados: tipo de fluido/uso ("oleo", "gas", "transicao", "opc") e
 * método de elevação ("BM", "BCP", "BCS", "GasLift", "GasStation"). "all" em qualquer um
 * deles significa "sem filtro". Imutável: cada mudança devolve um filtro novo (combina com
 * o estado do React).
 */

import type { Field } from "@/types/api";

export const ALL = "all";

export class FieldFilter {
  constructor(
    readonly category: string = ALL,
    readonly method: string = ALL,
  ) {}

  withCategory(category: string): FieldFilter {
    return new FieldFilter(category || ALL, this.method);
  }

  withMethod(method: string): FieldFilter {
    return new FieldFilter(this.category, method || ALL);
  }

  /** Se o filtro está ativo (algum critério diferente de "all"). */
  get active(): boolean {
    return this.category !== ALL || this.method !== ALL;
  }

  /** Se um campo passa nos dois filtros. */
  matches(field: Pick<Field, "tipo" | "metodoElevacao">): boolean {
    if (this.category !== ALL && field.tipo !== this.category) return false;
    if (this.method !== ALL && field.metodoElevacao !== this.method) return false;
    return true;
  }

  /** Quantos campos passam no filtro. */
  count(fields: Pick<Field, "tipo" | "metodoElevacao">[]): number {
    return fields.filter((field) => this.matches(field)).length;
  }
}
