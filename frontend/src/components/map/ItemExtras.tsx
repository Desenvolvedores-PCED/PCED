"use client";

/**
 * Conteúdo da janela de detalhes de qualquer item do mapa, depois dos dados da ANP: as quatro
 * seções (produção, quem opera, acervo científico, entrevistas) e, quando o item tem um campo
 * do conteúdo do site associado (ver associatedSeedField em src/domain/map/anpSearch.ts), o
 * botão do simulador em RV.
 */

import Link from "next/link";
import { useMemo } from "react";

import type { AnpFeature } from "@/domain/map/anpLayers";
import type { SeedAssociation } from "@/domain/map/anpSearch";
import { buildItemContent } from "@/domain/map/mockContent";
import { simulatorUrl } from "@/lib/routes";
import type { Field } from "@/types/api";

import { AcademicCollection, InterviewsSection, OperatorsCard, ProductionPanel } from "./ItemContentSections";

interface ItemExtrasProps {
  item: AnpFeature;
  association: SeedAssociation<Field> | null;
}

export function ItemExtras({ item, association }: ItemExtrasProps) {
  const content = useMemo(() => buildItemContent(item, association), [item, association]);
  const field = association?.field;
  return (
    <>
      <ProductionPanel section={content.production} />
      <OperatorsCard section={content.operators} />
      <AcademicCollection section={content.academic} />
      <InterviewsSection section={content.interviews} />

      {field && (
        <div className="drawer-actions">
          {field.rvDisponivel ? (
            <Link href={simulatorUrl(field.id)} className="btn btn-primary btn-grow">
              Abrir no Simulador 3D / RV
            </Link>
          ) : (
            <button type="button" className="btn btn-secondary btn-grow" disabled>
              RV em Desenvolvimento
            </button>
          )}
        </div>
      )}
    </>
  );
}
