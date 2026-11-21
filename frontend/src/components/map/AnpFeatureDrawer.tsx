"use client";

/**
 * Gaveta com os dados da ANP de um item (poço, campo, bloco, bacia...), no mesmo visual da gaveta
 * dos campos. Abre com o que já se tem (o item da busca, ou "Consultando a ANP…" num clique) e
 * completa com o detalhe de /api/anp/item/ (todos os atributos), mostrando o andamento.
 *
 * Se o clique acertou vários itens, mostra o mais específico (poço > instalação > duto > campo >
 * bloco > sísmica > bacia) e os demais em "Também neste ponto", que funcionam como abas. Cada
 * tipo tem seu layout (destaques, card) e ações (ver o campo do poço, os poços do campo, os
 * campos e blocos da bacia). Tudo vem da ANP e entra como texto.
 */

import { type ReactNode, useState } from "react";

import { usePlatform } from "@/components/platform/PlatformContext";
import {
  assistantQuestion,
  type FeatureAction,
  featureActions,
  featureLayout,
  sortBySpecificity,
} from "@/domain/map/anpFeatures";
import {
  ANP_LAYERS,
  type AnpFeature,
  type AnpFeatureInfo,
  type AnpSearchItem,
  anpItemUrl,
} from "@/domain/map/anpLayers";
import { basinName } from "@/domain/map/anpSearch";

import { DetailDrawer, StatBox } from "./DetailDrawer";
import { useJson } from "./useAnpApi";

/** O que a gaveta mostra: a consulta em andamento, o erro ou o resultado. */
export type AnpDrawerState =
  { status: "loading" } | { status: "error"; message: string } | { status: "ok"; info: AnpFeatureInfo };

const TITLE_ID = "drawerAnpTitle";
const DEFAULT_SOURCE = "ANP / GeoMaps";
const ITEM_ERROR = "Não foi possível carregar todos os dados deste item na ANP.";

/** Item com o detalhe completo de /api/anp/item/, quando ele tem id. */
function useItemDetail(item: AnpFeature | undefined) {
  const url = item?.modalidade && item.id ? anpItemUrl(item.modalidade, item.id) : null;
  return useJson<{ item: AnpSearchItem }>(url, ITEM_ERROR, true);
}

function layerLabel(id: string): string {
  return ANP_LAYERS.find((layer) => layer.id === id)?.label ?? id;
}

interface FeatureBodyProps {
  /** Item exibido (com o detalhe completo, quando já chegou). */
  item: AnpFeature;
  /** Item da lista (as abas comparam por ele). */
  base: AnpFeature;
  others: AnpFeature[];
  onPick: (item: AnpFeature) => void;
  info: AnpFeatureInfo;
  detail: { loading: boolean; error: string | null };
  extras?: ReactNode;
  onAction?: (action: FeatureAction) => void;
  onAskAssistant: () => void;
}

function FeatureBody({
  item,
  base,
  others,
  onPick,
  info,
  detail,
  extras,
  onAction,
  onAskAssistant,
}: FeatureBodyProps) {
  const layout = featureLayout(item, info.fonte);
  const actions = onAction ? featureActions(item, basinName) : [];
  return (
    <>
      {others.length > 0 && (
        <nav className="drawer-also" aria-label="Também neste ponto">
          <span className="filter-group-label">Também neste ponto</span>
          <div className="category-pills">
            {[base, ...others].map((entry, i) => (
              <button
                key={`${entry.camada}-${entry.titulo}-${i}`}
                type="button"
                className={`category-pill${entry === base ? " active" : ""}`}
                aria-pressed={entry === base}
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

      {detail.loading && (
        <p className="drawer-status" role="status">
          <span className="drawer-spinner" aria-hidden="true" /> Carregando todos os dados da ANP…
        </p>
      )}
      {detail.error && (
        <p className="drawer-status drawer-status-warning" role="alert">
          {detail.error}
        </p>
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
        {actions.map(({ label, action }) => (
          <button
            key={label}
            type="button"
            className="btn btn-outline btn-grow"
            onClick={() => onAction?.(action)}
          >
            {label}
          </button>
        ))}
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
  /** Ações que levam o painel de busca a itens ligados (ver campo, poços do campo...). */
  onAction?: (action: FeatureAction) => void;
}

export function AnpFeatureDrawer({ state, onClose, renderExtras, onAction }: AnpFeatureDrawerProps) {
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
  const detail = useItemDetail(current);
  const shown = detail.data?.item ?? current;

  const ask = () => {
    if (!shown) return;
    onClose();
    askAssistant(assistantQuestion(shown));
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
  } else if (info && current && shown) {
    const layout = featureLayout(shown, info.fonte);
    badge = layout.badge;
    badgeClass = layout.badgeClass;
    title = shown.titulo;
    subtitle = layout.subtitle || undefined;
    body = (
      <FeatureBody
        item={shown}
        base={current}
        others={others}
        onPick={(item) => setPicked({ info, item })}
        info={info}
        detail={detail}
        extras={renderExtras?.(shown)}
        onAction={onAction}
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
