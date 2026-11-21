"use client";

/**
 * Filtros detalhados da modalidade escolhida, montados a partir de /api/anp/filtros/: pílulas
 * para até 6 opções, uma lista com busca para mais que isso e dois campos (mín. e máx.) nos
 * intervalos. Os valores só valem ao sair do campo ou apertar Enter.
 */

import { type KeyboardEvent, useId } from "react";

import type { AnpFilterDef } from "@/domain/map/anpLayers";
import { choiceControl, type SearchState, withFilter } from "@/domain/map/anpSearch";

interface LayerFiltersProps {
  modality: string;
  defs: readonly AnpFilterDef[];
  state: SearchState;
  onChange: (state: SearchState) => void;
}

function commitOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter") event.currentTarget.blur();
}

function ChoiceFilter({
  def,
  name,
  state,
  onChange,
}: { def: AnpFilterDef; name: string } & Omit<LayerFiltersProps, "defs" | "modality">) {
  const listId = useId();
  const options = def.opcoes ?? [];
  const value = state.filters[name] ?? "";

  if (choiceControl(options) === "pills") {
    return (
      <div className="category-pills" role="group" aria-label={def.rotulo}>
        {options.map((option) => {
          const active = option.valor === value;
          return (
            <button
              key={option.valor}
              type="button"
              className={`category-pill category-pill-sm${active ? " active" : ""}`}
              aria-pressed={active}
              onClick={() => onChange(withFilter(state, name, active ? "" : option.valor))}
            >
              {option.rotulo}
              {option.total !== undefined && " "}
              {option.total !== undefined && (
                <span className="pill-count">{option.total.toLocaleString("pt-BR")}</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  const current = options.find((option) => option.valor === value);
  const commit = (text: string) => {
    const trimmed = text.trim();
    const option = options.find((o) => o.rotulo === trimmed || o.valor === trimmed);
    if (!trimmed) onChange(withFilter(state, name, ""));
    else if (option) onChange(withFilter(state, name, option.valor));
  };
  return (
    <>
      <input
        key={value}
        className="map-filter-input"
        type="search"
        list={listId}
        aria-label={def.rotulo}
        placeholder={`Todos (${options.length})`}
        defaultValue={current?.rotulo ?? value}
        onChange={(event) => {
          // Escolher uma opção da lista aplica na hora; texto livre só ao sair do campo
          if (options.some((o) => o.rotulo === event.currentTarget.value)) commit(event.currentTarget.value);
        }}
        onBlur={(event) => commit(event.currentTarget.value)}
        onKeyDown={commitOnEnter}
      />
      <datalist id={listId}>
        {options.map((option) => (
          <option key={option.valor} value={option.rotulo} />
        ))}
      </datalist>
    </>
  );
}

function RangeFilter({
  def,
  name,
  state,
  onChange,
}: { def: AnpFilterDef; name: string } & Omit<LayerFiltersProps, "defs" | "modality">) {
  const years = def.tipo === "intervalo_data";
  const input = (bound: "min" | "max", label: string) => {
    const key = `${name}_${bound}`;
    const value = state.filters[key] ?? "";
    return (
      <input
        key={`${key}:${value}`}
        className="map-filter-input"
        type="number"
        inputMode={years ? "numeric" : "decimal"}
        step={years ? 1 : "any"}
        min={def.min}
        max={def.max}
        aria-label={`${def.rotulo}: ${label}`}
        placeholder={label}
        defaultValue={value}
        onBlur={(event) => {
          const next = event.currentTarget.value.trim();
          if (next !== value) onChange(withFilter(state, key, next));
        }}
        onKeyDown={commitOnEnter}
      />
    );
  };
  return (
    <div className="map-filter-range">
      {input("min", years ? "De (ano)" : "Mínimo")}
      <span aria-hidden="true">–</span>
      {input("max", years ? "Até (ano)" : "Máximo")}
    </div>
  );
}

export function LayerFilters({ modality, defs, state, onChange }: LayerFiltersProps) {
  return (
    <div className="map-filters">
      {defs.map((def) => {
        const name = `${modality}.${def.chave}`;
        return (
          <div key={def.chave} className="filter-group">
            <span className="filter-group-label">{def.rotulo}</span>
            {def.tipo === "escolha" ? (
              <ChoiceFilter def={def} name={name} state={state} onChange={onChange} />
            ) : def.tipo === "texto" ? (
              <input
                key={state.filters[name] ?? ""}
                className="map-filter-input"
                type="search"
                aria-label={def.rotulo}
                defaultValue={state.filters[name] ?? ""}
                onBlur={(event) => onChange(withFilter(state, name, event.currentTarget.value))}
                onKeyDown={commitOnEnter}
              />
            ) : (
              <RangeFilter def={def} name={name} state={state} onChange={onChange} />
            )}
          </div>
        );
      })}
    </div>
  );
}
