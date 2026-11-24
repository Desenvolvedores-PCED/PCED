"use client";

/** Pílulas de modalidade do painel do mapa (Todos · Bacias · Campos · Poços...), com contadores. */

import type { AnpSearchGroup } from "@/domain/map/anpLayers";
import { ALL_TAB, MODALITIES, tabCount } from "@/domain/map/anpSearch";

interface ModalityTabsProps {
  tab: string;
  groups: readonly AnpSearchGroup[] | undefined;
  onChange: (tab: string) => void;
}

export function ModalityTabs({ tab, groups, onChange }: ModalityTabsProps) {
  const tabs = [{ key: ALL_TAB, label: "Todos" }, ...MODALITIES];
  return (
    <div className="category-pills map-modality-tabs" role="group" aria-label="Tipo de item">
      {tabs.map(({ key, label }) => {
        const count = tabCount(groups, key);
        const active = key === tab;
        return (
          <button
            key={key}
            type="button"
            className={`category-pill${active ? " active" : ""}`}
            aria-pressed={active}
            onClick={() => onChange(key)}
          >
            {label}
            {count !== undefined && " "}
            {count !== undefined && <span className="pill-count">{count.toLocaleString("pt-BR")}</span>}
          </button>
        );
      })}
    </div>
  );
}
