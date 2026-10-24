/**
 * Mapa esquemático da Bacia do Recôncavo em SVG — a implementação atual de MapView.
 *
 * Desenho base fixo (BasinDrawing) + um marcador por campo vindo da API. O React escapa
 * nomes e ids; as posições passam por Number() antes de entrar no atributo transform.
 * Os marcadores também funcionam pelo teclado (Tab + Enter/Espaço).
 */

import type { KeyboardEvent } from "react";

import type { MapField, MapViewProps } from "@/domain/map/MapView";
import type { FieldType } from "@/types/api";

import { BasinDrawing } from "./BasinDrawing";

/** Cor do marcador por tipo de campo (o padrão é óleo). */
const PIN_COLORS: Record<FieldType, string> = {
  oleo: "#f59e0b",
  gas: "#3b82f6",
  transicao: "#10b981",
  opc: "#8b5cf6",
};

interface PinProps {
  field: MapField;
  dimmed: boolean;
  active: boolean;
  onSelect: (fieldId: string) => void;
}

function FieldPin({ field, dimmed, active, onSelect }: PinProps) {
  const color = PIN_COLORS[field.tipo] ?? PIN_COLORS.oleo;
  // Largura do rótulo estimada pelo tamanho do nome (fonte de 10px)
  const labelWidth = field.nome.length * 7.2 + 14;
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    onSelect(field.id);
  };

  return (
    <g
      className={`map-pin-item${dimmed ? " is-dimmed" : ""}${active ? " active-pin" : ""}`}
      transform={`translate(${Number(field.mapX) || 0}, ${Number(field.mapY) || 0})`}
      role="button"
      tabIndex={dimmed ? -1 : 0}
      aria-label={`Abrir detalhes de ${field.nome}`}
      aria-pressed={active}
      onClick={() => onSelect(field.id)}
      onKeyDown={onKeyDown}
    >
      <circle cx="0" cy="0" r="14" fill={color} opacity="0.2" className="pin-pulse" />
      <circle cx="0" cy="0" r="8" fill={color} stroke="#ffffff" strokeWidth="2" filter="url(#glowGold)" />
      <rect
        x="12"
        y="-12"
        width={labelWidth}
        height="22"
        rx="4"
        fill="rgba(10, 14, 23, 0.85)"
        stroke="rgba(255,255,255,0.15)"
        strokeWidth="1"
      />
      <text x="18" y="3" fill="#ffffff" fontFamily="var(--font-display)" fontSize="10" fontWeight="600">
        {field.nome}
      </text>
    </g>
  );
}

export function SvgBasinMap({ fields, visibleIds, layers, highlightedId, onSelect }: MapViewProps) {
  return (
    <svg
      id="reconcavoMapSvg"
      viewBox="0 0 800 700"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label="Mapa esquemático da Bacia do Recôncavo com os campos"
    >
      <BasinDrawing layers={layers} />
      {/* Marcadores dos campos de petróleo e gás */}
      <g>
        {fields.map((field) => (
          <FieldPin
            key={field.id}
            field={field}
            dimmed={!visibleIds.has(field.id)}
            active={field.id === highlightedId}
            onSelect={onSelect}
          />
        ))}
      </g>
    </svg>
  );
}
