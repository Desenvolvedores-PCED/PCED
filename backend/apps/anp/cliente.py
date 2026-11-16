"""
Consulta GetFeatureInfo ao GeoServer da ANP.

O site manda só o ponto clicado e o zoom; daqui sai uma janela pequena de mapa (101 x 101
pixels) centrada no ponto, com a mesma escala que o visitante vê. Assim a tolerância do
clique (alguns pixels) vale igual em qualquer zoom, sem confiar em parâmetros WMS vindos
do navegador.
"""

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

from .camadas import LAYERS, present

log = logging.getLogger(__name__)

#: Tamanho da janela consultada (pixels) e do raio de tolerância do clique
WINDOW_PX = 101
CLICK_TOLERANCE_PX = 8
#: Itens por camada (o GeoServer devolve os mais próximos primeiro)
FEATURES_PER_LAYER = 5
CACHE_SECONDS = 600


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
    base = settings.ANP_WMS_URL
    # O endereço vem da configuração; só http(s), nunca file:// ou outros esquemas
    if urllib.parse.urlparse(base).scheme not in ("https", "http"):
        raise ImproperlyConfigured("ANP_WMS_URL deve começar com https://")
    url = f"{base}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": "PCED-mapa/1.0"})  # noqa: S310
    try:
        with urllib.request.urlopen(request, timeout=settings.ANP_TIMEOUT_SECONDS) as response:  # noqa: S310
            data = json.loads(response.read(2_000_000))
        features = data["features"]
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, TypeError) as exc:
        log.warning("Falha ao consultar a camada %s da ANP: %s", key, exc)
        raise AnpUnavailable(key) from exc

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

    def run(key: str):
        try:
            return key, _query_layer(key, lat, lng, zoom)
        except AnpUnavailable:
            return key, None

    with ThreadPoolExecutor(max_workers=min(4, len(keys))) as pool:
        results = list(pool.map(run, keys))

    failed = [key for key, items in results if items is None]
    if failed and len(failed) == len(keys):
        raise AnpUnavailable(",".join(failed))
    items = [item for _, layer_items in results if layer_items for item in layer_items]
    return items, failed
