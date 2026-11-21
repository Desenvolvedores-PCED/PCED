"use client";

/**
 * Gaveta com os dados da ANP de um ponto do mapa (poço, campo, bloco, bacia...), no mesmo visual
 * da gaveta dos campos. Abre já em "Consultando a ANP…" e troca para o resultado ou o erro.
 *
 * Se o clique acertou vários itens, mostra o mais específico (poço > campo > bloco > bacia) e
 * os demais em "Também neste ponto", que funcionam como abas. Tudo vem da ANP e entra como texto.
 */

import { type ReactNode, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import { assistantQuestion, featureLayout, sortBySpecificity } from "@/domain/map/anpFeatures";
import { ANP_LAYERS, type AnpFeature, type AnpFeatureInfo } from "@/domain/map/anpLayers";

import { DetailDrawer, StatBox } from "./DetailDrawer";

/** O que a gaveta mostra: a consulta em andamento, o erro ou o resultado. */
export type AnpDrawerState =
  { status: "loading" } | { status: "error"; message: string } | { status: "ok"; info: AnpFeatureInfo };

const TITLE_ID = "drawerAnpTitle";
const DEFAULT_SOURCE = "ANP / GeoMaps";

function layerLabel(id: string): string {
  return ANP_LAYERS.find((layer) => layer.id === id)?.label ?? id;
}

interface FeatureBodyProps {
  item: AnpFeature;
  others: AnpFeature[];
  onPick: (item: AnpFeature) => void;
  info: AnpFeatureInfo;
  extras?: ReactNode;
  onAskAssistant: () => void;
}

function FeatureBody({ item, others, onPick, info, extras, onAskAssistant }: FeatureBodyProps) {
  const layout = featureLayout(item, info.fonte);
  return (
    <>
      {others.length > 0 && (
        <nav className="drawer-also" aria-label="Também neste ponto">
          <span className="filter-group-label">Também neste ponto</span>
          <div className="category-pills">
            {[item, ...others].map((entry, i) => (
              <button
                key={`${entry.camada}-${entry.titulo}-${i}`}
                type="button"
                className={`category-pill${entry === item ? " active" : ""}`}
                aria-pressed={entry === item}
                onClick={() => onPick(entry)}
              >
                {entry.tipo}: {entry.titulo}
              </button>
            ))}
          </div>
        </nav>
      )}

      {layout.stats.length > 0 && (
        <div className="field-stat-grid">
          {layout.stats.map((stat) => (
            <StatBox key={stat.label} value={stat.value} label={stat.label} />
          ))}
        </div>
      )}

      {layout.details.length > 0 && (
        <div className="drawer-card">
          <h4 className="drawer-title drawer-title-tight">Dados da ANP</h4>
          <dl className="drawer-attrs">
            {layout.details.map((attr) => (
              <div key={attr.chave} className="drawer-attr">
                <dt>{attr.rotulo}</dt>
                <dd>{attr.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {extras}

      {info.indisponiveis.length > 0 && (
        <p className="drawer-status drawer-status-warning">
          Sem resposta da ANP para: {info.indisponiveis.map(layerLabel).join(", ")}.
        </p>
      )}

      <div className="drawer-actions">
        <button type="button" className="btn btn-cyan btn-grow" onClick={onAskAssistant}>
          Consultar IA
        </button>
      </div>
      <p className="drawer-source">Fonte: {info.fonte}</p>
    </>
  );
}

interface AnpFeatureDrawerProps {
  /** null com a gaveta fechada. */
  state: AnpDrawerState | null;
  onClose: () => void;
  /** Conteúdo extra do item aberto (ex.: acervo do campo, quando existe). */
  renderExtras?: (item: AnpFeature) => ReactNode;
}

export function AnpFeatureDrawer({ state, onClose, renderExtras }: AnpFeatureDrawerProps) {
  const { askAssistant } = usePlatform();
  const info = state?.status === "ok" ? state.info : null;
  const items = info ? sortBySpecificity(info.itens) : [];

  // Item escolhido em "Também neste ponto"; volta ao mais específico a cada nova consulta
  const [picked, setPicked] = useState<{ info: AnpFeatureInfo | null; item: AnpFeature | null }>({
    info: null,
    item: null,
  });
  const current = picked.info === info && picked.item && items.includes(picked.item) ? picked.item : items[0];
  const others = items.filter((entry) => entry !== current);

  const ask = () => {
    if (!current) return;
    onClose();
    askAssistant(assistantQuestion(current));
  };

  let badge = DEFAULT_SOURCE;
  let badgeClass = "badge-gas";
  let title = "Consultando a ANP…";
  let subtitle: string | undefined;
  let body: ReactNode = (
    <p className="drawer-status" role="status">
      <span className="drawer-spinner" aria-hidden="true" /> Consultando a ANP…
    </p>
  );

  if (state?.status === "error") {
    title = "ANP indisponível";
    body = (
      <p className="drawer-status drawer-status-warning" role="alert">
        {state.message}
      </p>
    );
  } else if (info && !current) {
    title = "Nada encontrado";
    body = (
      <p className="drawer-status" role="status">
        Nada encontrado neste ponto nas camadas ligadas.
      </p>
    );
  } else if (info && current) {
    const layout = featureLayout(current, info.fonte);
    badge = layout.badge;
    badgeClass = layout.badgeClass;
    title = current.titulo;
    subtitle = layout.subtitle || undefined;
    body = (
      <FeatureBody
        item={current}
        others={others}
        onPick={(item) => setPicked({ info, item })}
        info={info}
        extras={renderExtras?.(current)}
        onAskAssistant={ask}
      />
    );
  }

  return (
    <DetailDrawer
      open={state !== null}
      onClose={onClose}
      titleId={TITLE_ID}
      badge={badge}
      badgeClass={badgeClass}
      title={title}
      subtitle={subtitle}
      closeLabel="Fechar detalhes da ANP"
      bodyKey={current ? `${current.camada}:${current.titulo}` : state?.status}
    >
      {body}
    </DetailDrawer>
  );
}
