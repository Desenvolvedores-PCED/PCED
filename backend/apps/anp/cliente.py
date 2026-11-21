"""
Consultas ao GeoServer da ANP.

- Clique no mapa (WMS GetFeatureInfo): o site manda só o ponto clicado e o zoom; daqui sai uma
  janela pequena de mapa (101 x 101 pixels) centrada no ponto, com a mesma escala que o
  visitante vê. Assim a tolerância do clique (alguns pixels) vale igual em qualquer zoom, sem
  confiar em parâmetros WMS vindos do navegador.
- Busca por nome e lista de campos (WFS GetFeature): filtro CQL montado aqui (ver busca.py),
  limitado à bacia do site, com a geometria simplificada para o destaque no mapa.
"""

import hashlib
import json
import logging
import math
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from django.conf import settings
from django.core.cache import cache
from django.core.exceptions import ImproperlyConfigured

from . import busca
from .camadas import LAYERS, AnpLayer, present

log = logging.getLogger(__name__)

#: Tamanho da janela consultada (pixels) e do raio de tolerância do clique
WINDOW_PX = 101
CLICK_TOLERANCE_PX = 8
#: Itens por camada (o GeoServer devolve os mais próximos primeiro)
FEATURES_PER_LAYER = 5
CACHE_SECONDS = 600
#: Busca: quantos itens pedir à ANP por camada (para ordenar) e quantos devolver
SEARCH_FETCH = 50
SEARCH_RESULTS = 10
#: Lista de campos da bacia: muda raramente
FIELDS_CACHE_SECONDS = 24 * 3600
FIELDS_MAX = 500


class AnpUnavailable(Exception):
    """O servidor da ANP não respondeu ou devolveu algo inesperado."""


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


def _get_features(base: str, params: dict, key: str) -> list[dict]:
    """Feições (GeoJSON) de uma consulta ao GeoServer, ou AnpUnavailable."""
    # O endereço vem da configuração; só http(s), nunca file:// ou outros esquemas
    if urllib.parse.urlparse(base).scheme not in ("https", "http"):
        raise ImproperlyConfigured("Os endereços da ANP devem começar com https://")
    url = f"{base}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": "PCED-mapa/1.0"})  # noqa: S310
    try:
        with urllib.request.urlopen(request, timeout=settings.ANP_TIMEOUT_SECONDS) as response:  # noqa: S310
            data = json.loads(response.read(5_000_000))
        features = data["features"]
        if not isinstance(features, list):
            raise TypeError("features")
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError) as exc:
        log.warning("Falha ao consultar a camada %s da ANP: %s", key, exc)
        raise AnpUnavailable(key) from exc
    return features


def _query_layer(key: str, lat: float, lng: float, zoom: int) -> list[dict]:
    """Itens de uma camada no ponto (com cache: o mesmo clique não volta à ANP)."""
    cache_key = f"anp:info:{key}:{lat:.5f}:{lng:.5f}:{zoom}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    layer = LAYERS[key]
    names = ",".join(layer.wms)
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
    features = _get_features(settings.ANP_WMS_URL, params, key)
    items = []
    for feature in features[:FEATURES_PER_LAYER]:
        item = present(layer, feature.get("properties") or {})
        # A ANP repete feições (ex.: o mesmo levantamento em mais de uma versão); só uma vez
        if item not in items:
            items.append(item)
    cache.set(cache_key, items, CACHE_SECONDS)
    return items


def feature_info(keys: list[str], lat: float, lng: float, zoom: int) -> tuple[list[dict], list[str]]:
    """
    Itens de todas as camadas pedidas no ponto, na ordem das camadas.

    Returns:
        (itens, camadas que falharam). Se todas falharem, levanta AnpUnavailable.
    """

    return _parallel(keys, lambda key: _query_layer(key, lat, lng, zoom))


# ---------------------------------------------------------------------------
# Busca por nome e lista de campos (WFS)
# ---------------------------------------------------------------------------


def _wfs(layer: AnpLayer, cql: str, count: int) -> list[dict]:
    """Feições de uma camada que passam no filtro CQL (só os atributos que o site usa)."""
    attrs = dict.fromkeys([*layer.title_attrs, *(a for a, _ in layer.attrs), layer.basin_attr])
    params = {
        "service": "WFS",
        "version": "2.0.0",
        "request": "GetFeature",
        "typeNames": layer.wms[0],
        "outputFormat": "application/json",
        "srsName": "EPSG:4326",
        "count": count,
        "propertyName": ",".join([*(a for a in attrs if a), layer.geometry]),
        "CQL_FILTER": cql,
    }
    return _get_features(settings.ANP_WFS_URL, params, layer.key)


def _result(layer: AnpLayer, feature: dict) -> dict:
    """Item como o do clique (present) + caixa e geometria simplificada para o destaque."""
    geometry = feature.get("geometry")
    return {
        **present(layer, feature.get("properties") or {}),
        "bbox": busca.bbox(geometry),
        "geometria": busca.simplify(geometry),
    }


def _search_layer(key: str, text: str) -> list[dict]:
    basin = settings.ANP_BACIA
    digest = hashlib.sha256(f"{key}|{basin}|{text}".encode()).hexdigest()[:32]
    cache_key = f"anp:busca:{digest}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    layer = LAYERS[key]
    features = _wfs(layer, busca.cql_filter(layer, text, basin), SEARCH_FETCH)
    results = []
    for feature in features:
        item = _result(layer, feature)
        if item["bbox"] and all(item["titulo"] != r["titulo"] for r in results):
            results.append(item)
    results.sort(key=lambda r: busca.rank(r["titulo"], text))
    results = results[:SEARCH_RESULTS]
    cache.set(cache_key, results, CACHE_SECONDS)
    return results


def _parallel(keys: list[str], fn) -> tuple[list[dict], list[str]]:
    """Roda fn(camada) em paralelo; junta os itens na ordem das camadas e lista as que falharam."""

    def run(key: str):
        try:
            return key, fn(key)
        except AnpUnavailable:
            return key, None

    with ThreadPoolExecutor(max_workers=min(4, len(keys))) as pool:
        results = list(pool.map(run, keys))
    failed = [key for key, items in results if items is None]
    if failed and len(failed) == len(keys):
        raise AnpUnavailable(",".join(failed))
    return [item for _, items in results if items for item in items], failed


def search(keys: list[str], text: str) -> tuple[list[dict], list[str]]:
    """
    Itens cujo nome contém `text` (já limpo por busca.clean_query), na bacia do site.

    Returns:
        (resultados, camadas que falharam). Se todas falharem, levanta AnpUnavailable.
    """
    return _parallel(keys, lambda key: _search_layer(key, text))


def basin_fields(basin: str) -> list[dict]:
    """Todos os campos de produção da bacia, em ordem alfabética (cache longo)."""
    name = busca.normalize_name(basin)
    cache_key = f"anp:campos:{hashlib.sha256(name.encode()).hexdigest()[:32]}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    layer = LAYERS["campos"]
    features = _wfs(layer, busca.basin_filter(layer, basin), FIELDS_MAX)
    results = [item for item in (_result(layer, f) for f in features) if item["bbox"]]
    results.sort(key=lambda r: busca.normalize_name(r["titulo"]))
    cache.set(cache_key, results, FIELDS_CACHE_SECONDS)
    return results
