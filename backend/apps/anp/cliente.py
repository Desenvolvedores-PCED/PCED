"""
Consultas ao GeoServer da ANP.

- Clique no mapa (WMS GetFeatureInfo): o site manda só o ponto clicado e o zoom; daqui sai uma
  janela pequena de mapa (101 x 101 pixels) centrada no ponto, com a mesma escala que o
  visitante vê. Assim a tolerância do clique (alguns pixels) vale igual em qualquer zoom, sem
  confiar em parâmetros WMS vindos do navegador. Cada subcamada é consultada à parte, para que
  todo item saia com o id que abre o detalhe completo.
- Busca, filtros e detalhe (WFS GetFeature): o CQL vem de filtros.py (listas fechadas), sempre
  limitado à bacia escolhida; a geometria volta simplificada para o destaque no mapa.

Tudo passa por cache: 10 min para buscas e cliques, 24 h para opções de filtros e bacias.
"""

import hashlib
import html
import json
import logging
import math
import re
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured

from . import busca, filtros
from .camadas import LAYERS, format_value, present
from .filtros import MODALIDADES, Modalidade, Subcamada

log = logging.getLogger(__name__)

#: Tamanho da janela consultada (pixels) e do raio de tolerância do clique
WINDOW_PX = 101
CLICK_TOLERANCE_PX = 8
#: Itens por camada (o GeoServer devolve os mais próximos primeiro)
FEATURES_PER_LAYER = 5
CACHE_SECONDS = 600
LONG_CACHE_SECONDS = 24 * 3600
#: Lote máximo pedido a uma subcamada (paginação que junta várias subcamadas)
MERGE_MAX = 500

_NUMBER_MATCHED = re.compile(r'numberMatched="(\d+)"')
#: <wfs:member><sisroc:operadora>Petrobras</sisroc:operadora></wfs:member> (valores vazios ficam de fora)
_MEMBER = re.compile(r"<wfs:member>\s*<([\w:]+)>([^<]*)</\1>\s*</wfs:member>")


class AnpUnavailable(Exception):
    """O servidor da ANP não respondeu ou devolveu algo inesperado."""


class NotFound(Exception):
    """O item pedido não existe (ou não existe mais) na ANP."""


def _cache_key(prefix: str, *parts) -> str:
    digest = hashlib.sha256(json.dumps(parts, ensure_ascii=False, default=str).encode()).hexdigest()[:40]
    return f"anp:{prefix}:{digest}"


def _cached(key: str, seconds: int, fn):
    value = cache.get(key)
    if value is None:
        value = fn()
        cache.set(key, value, seconds)
    return value


def _get(base: str, params: dict, key: str) -> bytes:
    """Corpo da resposta do GeoServer, ou AnpUnavailable."""
    # O endereço vem da configuração; só http(s), nunca file:// ou outros esquemas
    if urllib.parse.urlparse(base).scheme not in ("https", "http"):
        raise ImproperlyConfigured("Os endereços da ANP devem começar com https://")
    url = f"{base}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": "PCED-mapa/1.0"})  # noqa: S310
    try:
        with urllib.request.urlopen(request, timeout=settings.ANP_TIMEOUT_SECONDS) as response:  # noqa: S310
            return response.read(10_000_000)
    except (urllib.error.URLError, TimeoutError, ValueError) as exc:
        log.warning("Falha ao consultar a camada %s da ANP: %s", key, exc)
        raise AnpUnavailable(key) from exc


def _get_json(base: str, params: dict, key: str) -> dict:
    """FeatureCollection (GeoJSON) da ANP, ou AnpUnavailable."""
    body = _get(base, params, key)
    try:
        data = json.loads(body)
        if not isinstance(data["features"], list):
            raise TypeError("features")
    except (ValueError, KeyError, TypeError) as exc:
        log.warning("Resposta inesperada da camada %s da ANP: %s", key, exc)
        raise AnpUnavailable(key) from exc
    return data


def _parallel(keys: list, fn) -> tuple[list, list]:
    """Roda fn(chave) em paralelo; devolve [(chave, resultado)] e as chaves que falharam."""

    def run(key):
        try:
            return key, fn(key)
        except AnpUnavailable:
            return key, None

    with ThreadPoolExecutor(max_workers=max(1, min(6, len(keys)))) as pool:
        results = list(pool.map(run, keys))
    failed = [key for key, value in results if value is None]
    if keys and len(failed) == len(keys):
        raise AnpUnavailable(",".join(map(str, failed)))
    return [(key, value) for key, value in results if value is not None], failed


# ---------------------------------------------------------------------------
# Clique no mapa (WMS GetFeatureInfo)
# ---------------------------------------------------------------------------


def _bbox(lat: float, lng: float, zoom: int) -> str:
    """Caixa (EPSG:4326, ordem lon/lat do WMS 1.1.1) da janela centrada no ponto."""
    deg_per_px_lng = 360 / (256 * 2**zoom)
    # No Web Mercator o grau de latitude "encolhe" com cos(lat); vale bem para janelas pequenas
    deg_per_px_lat = deg_per_px_lng * math.cos(math.radians(lat))
    half = WINDOW_PX / 2
    return ",".join(
        f"{v:.7f}"
        for v in (
            lng - half * deg_per_px_lng,
            lat - half * deg_per_px_lat,
            lng + half * deg_per_px_lng,
            lat + half * deg_per_px_lat,
        )
    )


def _subs_of_layer(key: str) -> list[tuple[Modalidade, int, Subcamada]]:
    """Subcamadas (com a modalidade e o índice) que formam uma camada do mapa."""
    return [
        (mod, index, sub)
        for mod in MODALIDADES.values()
        for index, sub in enumerate(mod.subcamadas)
        if sub.camada == key
    ]


def _query_layer(key: str, lat: float, lng: float, zoom: int) -> list[dict]:
    """Itens de uma camada no ponto (com cache: o mesmo clique não volta à ANP)."""
    cache_key = f"anp:info:{key}:{lat:.5f}:{lng:.5f}:{zoom}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    layer = LAYERS[key]
    subs = _subs_of_layer(key) or [(None, None, None)]

    def query(entry):
        mod, index, sub = entry
        names = sub.wfs if sub else ",".join(layer.wms)
        params = {
            "service": "WMS",
            "version": "1.1.1",
            "request": "GetFeatureInfo",
            "srs": "EPSG:4326",
            "bbox": _bbox(lat, lng, zoom),
            "width": WINDOW_PX,
            "height": WINDOW_PX,
            "x": WINDOW_PX // 2,
            "y": WINDOW_PX // 2,
            "layers": names,
            "query_layers": names,
            "styles": "",
            "info_format": "application/json",
            "feature_count": FEATURES_PER_LAYER,
            "buffer": CLICK_TOLERANCE_PX,
        }
        items = []
        for feature in _get_json(settings.ANP_WMS_URL, params, key)["features"][:FEATURES_PER_LAYER]:
            item = present(layer, feature.get("properties") or {})
            if sub:
                item["tipo"] = sub.rotulo
                # Sem id (ex.: terminais, que não estão no WFS) a janela mostra só o que veio aqui
                item["modalidade"] = mod.chave if sub.buscavel else None
                item["id"] = filtros.item_id(index, sub, feature) if sub.buscavel else None
            items.append(item)
        return items

    # Se todas as subcamadas falharem, _parallel levanta AnpUnavailable
    results, failed = _parallel(subs, query)
    items = []
    for _, sub_items in results:
        for item in sub_items:
            # A ANP repete feições (ex.: o mesmo levantamento em mais de uma versão); só uma vez
            if item not in items:
                items.append(item)
    # Falha parcial: devolve o que veio, mas sem guardar no cache
    if not failed:
        cache.set(cache_key, items, CACHE_SECONDS)
    return items


def feature_info(keys: list[str], lat: float, lng: float, zoom: int) -> tuple[list[dict], list[str]]:
    """
    Itens de todas as camadas pedidas no ponto, na ordem das camadas.

    Returns:
        (itens, camadas que falharam). Se todas falharem, levanta AnpUnavailable.
    """
    results, failed = _parallel(keys, lambda key: _query_layer(key, lat, lng, zoom))
    return [item for _, items in results for item in items], failed


# ---------------------------------------------------------------------------
# WFS: bacias, opções de filtros, busca e detalhe
# ---------------------------------------------------------------------------


def _wfs_params(sub: Subcamada, cql: str, **extra) -> dict:
    return {
        "service": "WFS",
        "version": "2.0.0",
        "request": "GetFeature",
        "typeNames": sub.wfs,
        "outputFormat": "application/json",
        "srsName": "EPSG:4326",
        "CQL_FILTER": cql,
        **extra,
    }


def _hits(sub: Subcamada, cql: str) -> int:
    """Quantos itens passam no filtro (resultType=hits: o GeoServer só conta)."""

    def fetch():
        # Sem ordem explícita, camadas sem chave primária (ex.: bacias) recusam a contagem
        params = _wfs_params(sub, cql, resultType="hits", sortBy=f"{sub.nomes[0]} ASC")
        params.pop("outputFormat")
        match = _NUMBER_MATCHED.search(
            _get(settings.ANP_WFS_URL, params, sub.camada).decode(errors="replace")
        )
        if not match:
            raise AnpUnavailable(sub.camada)
        return int(match.group(1))

    return _cached(_cache_key("hits", sub.wfs, cql), CACHE_SECONDS, fetch)


def _page(sub: Subcamada, cql: str, start: int, count: int) -> tuple[list[dict], int]:
    """Uma página de feições (em ordem alfabética do nome) e o total que passa no filtro."""

    def fetch():
        params = _wfs_params(sub, cql, startIndex=start, count=count, sortBy=f"{sub.nomes[0]} ASC")
        data = _get_json(settings.ANP_WFS_URL, params, sub.camada)
        total = data.get("numberMatched")
        if not isinstance(total, int):
            total = (
                data.get("totalFeatures")
                if isinstance(data.get("totalFeatures"), int)
                else len(data["features"])
            )
        return data["features"], total

    return _cached(_cache_key("page", sub.wfs, cql, start, count), CACHE_SECONDS, fetch)


def basin_names() -> list[str]:
    """Nomes das bacias (como em NOM_BACIA: "Recôncavo", "Tucano Sul"...), para o filtro Bacia."""

    def fetch():
        sub = MODALIDADES["bacias"].subcamadas[0]
        params = _wfs_params(sub, "INCLUDE", propertyName="name")
        features = _get_json(settings.ANP_WFS_URL, params, "bacias")["features"]
        names = {
            busca.basin_display_name(str((f.get("properties") or {}).get("name") or "")) for f in features
        }
        return sorted((n for n in names if n), key=busca.normalize_name)

    return _cached("anp:bacias:nomes", LONG_CACHE_SECONDS, fetch)


def basin_bbox(basin: str) -> list[float] | None:
    """Caixa [oeste, sul, leste, norte] da bacia (polígonos de terra e mar juntos)."""

    def fetch():
        mod = MODALIDADES["bacias"]
        sub = mod.subcamadas[0]
        cql = filtros.basin_cql(mod, sub, basin, None)
        features = _get_json(settings.ANP_WFS_URL, _wfs_params(sub, cql), "bacias")["features"]
        boxes = [b for b in (busca.bbox(f.get("geometry")) for f in features) if b]
        if not boxes:
            return []
        return [
            min(b[0] for b in boxes),
            min(b[1] for b in boxes),
            max(b[2] for b in boxes),
            max(b[3] for b in boxes),
        ]

    return _cached(_cache_key("bbox", busca.normalize_name(basin)), LONG_CACHE_SECONDS, fetch) or None


def _basin_part(mod: Modalidade, sub: Subcamada, basin: str) -> str | None:
    needs_box = not mod.bacia_attr and mod.chave != "bacias"
    return filtros.basin_cql(mod, sub, basin, basin_bbox(basin) if needs_box else None)


def _property_values(sub: Subcamada, attr: str, cql: str) -> list[str]:
    """Valores de um atributo nos itens que passam no filtro (WFS 2.0 GetPropertyValue)."""
    params = {
        "service": "WFS",
        "version": "2.0.0",
        "request": "GetPropertyValue",
        "typeNames": sub.wfs,
        "valueReference": attr,
        "CQL_FILTER": cql,
    }
    body = _get(settings.ANP_WFS_URL, params, sub.camada).decode(errors="replace")
    if "ValueCollection" not in body:
        raise AnpUnavailable(sub.camada)
    return [html.unescape(value) for _, value in _MEMBER.findall(body)]


def filter_options(mod: Modalidade, basin: str) -> dict[str, list[dict]]:
    """
    Opções de cada filtro de escolha na bacia: {chave: [{valor, rotulo, total}]}, das mais comuns
    para as menos comuns. Valores lidos do WFS (GetPropertyValue, só o atributo, sem geometria),
    em cache por 24 h.
    """
    choices = [f for f in mod.filtros if f.tipo == filtros.ESCOLHA]
    if not choices:
        return {}

    def fetch():
        jobs = []
        for _, sub in filtros.selected_subs(mod, {}):
            cql = filtros.build_cql(mod, sub, text=None, filters={}, basin_part=_basin_part(mod, sub, basin))
            jobs += [(f.chave, sub, f.atributo, cql) for f in choices]
        results, failed = _parallel(jobs, lambda job: _property_values(job[1], job[2], job[3]))
        if failed:
            raise AnpUnavailable(mod.chave)
        counters = {f.chave: Counter() for f in choices}
        for (key, *_), values in results:
            counters[key].update(v for v in values if format_value(v) is not None)
        return {
            key: [
                {"valor": value, "rotulo": format_value(value), "total": total}
                for value, total in sorted(
                    counter.items(), key=lambda kv: (-kv[1], format_value(kv[0]) or "")
                )
            ]
            for key, counter in counters.items()
        }

    return _cached(_cache_key("opcoes", mod.chave, busca.normalize_name(basin)), LONG_CACHE_SECONDS, fetch)


def _value(item: dict, attr: str) -> str | None:
    return next((a["valor"] for a in item["atributos"] if a["chave"] == attr), None)


def _result(mod: Modalidade, index: int, sub: Subcamada, feature: dict, complete: bool = False) -> dict:
    """Item da busca/detalhe: present() + id, tipo da subcamada, subtítulo, selos e geometria."""
    geometry = feature.get("geometry")
    props = feature.get("properties") or {}
    item = present(LAYERS[sub.camada], props, complete=complete)
    item["tipo"] = sub.rotulo
    item["modalidade"] = mod.chave
    item["id"] = filtros.item_id(index, sub, feature)
    subtitle = [format_value(props.get(attr)) for attr in mod.subtitulo]
    item["subtitulo"] = " • ".join(dict.fromkeys(v for v in subtitle if v))
    item["selos"] = [v for v in (format_value(props.get(attr)) for attr in mod.selos) if v]
    item["bbox"] = busca.bbox(geometry)
    item["geometria"] = busca.simplify(geometry)
    return item


def _search_mod(
    mod: Modalidade,
    *,
    text: str | None,
    filters: dict,
    basin: str,
    page: int,
    limit: int,
    count_only: bool,
    reservoir: dict[str, str],
) -> dict:
    subs = filtros.selected_subs(mod, filters)
    extra = tuple(reservoir) if mod.chave == "campos" and text else ()
    cqls = [
        (
            index,
            sub,
            filtros.build_cql(
                mod,
                sub,
                text=text,
                filters=filters,
                basin_part=_basin_part(mod, sub, basin),
                extra_names=extra,
            ),
        )
        for index, sub in subs
    ]
    group = {"modalidade": mod.chave, "rotulo": mod.rotulo, "pagina": page, "limite": limit, "itens": []}
    if count_only:
        group["total"] = sum(_hits(sub, cql) for _, sub, cql in cqls)
        return group

    start = (page - 1) * limit
    if len(cqls) == 1:
        index, sub, cql = cqls[0]
        features, total = _page(sub, cql, start, limit)
        items = [_result(mod, index, sub, f) for f in features]
    else:
        # Várias subcamadas: pede o começo de cada uma, junta em ordem alfabética e corta
        items, total = [], 0
        wanted = min(start + limit, MERGE_MAX)
        for index, sub, cql in cqls:
            features, sub_total = _page(sub, cql, 0, wanted)
            total += sub_total
            items += [_result(mod, index, sub, f) for f in features]
        items.sort(key=lambda entry: busca.normalize_name(entry["titulo"]))
        items = items[start : start + limit]

    for item in items:
        name = busca.normalize_name(item["titulo"])
        if name in reservoir and text and text not in name:
            item["motivo"] = f"Reservatório: {reservoir[name]}"
    group["total"] = total
    group["itens"] = [i for i in items if i["bbox"]]
    return group


def search(
    mods: list[str],
    *,
    text: str | None,
    filters: dict[str, dict],
    basin: str,
    page: int,
    limit: int,
    focus: str | None,
    reservoir: dict[str, str] | None = None,
) -> tuple[list[dict], list[str]]:
    """
    Grupos de resultados por modalidade, na ordem pedida. Com `focus`, só a modalidade em foco
    traz itens; as outras trazem só o total (para os contadores das abas).

    Returns:
        (grupos, modalidades que falharam). Se todas falharem, levanta AnpUnavailable.
    """
    results, failed = _parallel(
        mods,
        lambda key: _search_mod(
            MODALIDADES[key],
            text=text,
            filters=filters.get(key, {}),
            basin=basin,
            page=page if (focus or len(mods) == 1) else 1,
            limit=limit,
            count_only=bool(focus) and key != focus,
            reservoir=reservoir or {},
        ),
    )
    return [group for _, group in results], failed


def item(mod: Modalidade, index: int, sub: Subcamada, value: str) -> dict:
    """Detalhe completo de um item (todos os atributos formatados + geometria)."""

    def fetch():
        if sub.id_attr:
            literal = value if sub.id_numerico else busca.cql_literal(value)
            params = _wfs_params(sub, f"{sub.id_attr} = {literal}", count=1)
        else:
            params = _wfs_params(sub, "INCLUDE", resourceId=value)
            params.pop("CQL_FILTER")
        features = _get_json(settings.ANP_WFS_URL, params, sub.camada)["features"]
        return _result(mod, index, sub, features[0], complete=True) if features else {}

    found = _cached(_cache_key("item", sub.wfs, value), CACHE_SECONDS, fetch)
    if not found:
        raise NotFound(value)
    return found
