"""
Views das camadas da ANP.

GET /api/anp/info/?camadas=pocos,campos&lat=-12.46&lng=-38.49&zoom=13
    o que as camadas ligadas têm no ponto clicado.
GET /api/anp/busca/?q=candeias&camadas=pocos,campos,bacias,blocos
    itens da bacia do site cujo nome contém o texto, com caixa e geometria para o destaque.
GET /api/anp/campos/?bacia=Recôncavo
    todos os campos de produção da bacia (lista lateral do mapa), no mesmo formato da busca.

Públicas e só leitura, mas cada chamada gera consultas a um servidor de terceiros, por isso
têm cache e limite de uso por visitante.
"""

import math

from django.conf import settings
from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from apps.core.http import ApiError, api_errors
from apps.core.security.client import client_fingerprint
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .. import busca, cliente
from ..camadas import LAYERS, SEARCH_LAYERS

# Território brasileiro com folga: fora disso a ANP não tem dados
LAT_RANGE = (-35.0, 7.0)
LNG_RANGE = (-75.0, -28.0)
ZOOM_RANGE = (0, 22)


def _number(request: HttpRequest, name: str, low: float, high: float) -> float:
    try:
        value = float(request.GET[name])
    except (KeyError, ValueError):
        raise ApiError(f"Informe {name}.") from None
    if not math.isfinite(value) or not low <= value <= high:
        raise ApiError(f"{name} fora do intervalo permitido.")
    return value


ANP_DOWN = "O servidor da ANP não respondeu. Tente de novo em instantes."


def _json(data: dict) -> JsonResponse:
    return JsonResponse({**data, "fonte": "ANP / GeoMaps"}, json_dumps_params={"ensure_ascii": False})


def _limit(request: HttpRequest, scope: str) -> None:
    RateLimiter(scope, RateLimit.parse(settings.RATE_LIMITS[scope])).hit(client_fingerprint(request))


def _layer_keys(request: HttpRequest, allowed, default: str = "") -> list[str]:
    raw_keys = [k for k in request.GET.get("camadas", default).split(",") if k]
    keys = list(dict.fromkeys(raw_keys))  # sem repetidos, na ordem pedida
    if not keys:
        raise ApiError("Informe ao menos uma camada.")
    if any(k not in allowed for k in keys):
        raise ApiError("Camada desconhecida.")
    return keys


@require_GET
@api_errors
def feature_info(request: HttpRequest) -> JsonResponse:
    keys = _layer_keys(request, LAYERS)

    lat = _number(request, "lat", *LAT_RANGE)
    lng = _number(request, "lng", *LNG_RANGE)
    zoom = _number(request, "zoom", *ZOOM_RANGE)
    if zoom != int(zoom):
        raise ApiError("zoom deve ser inteiro.")

    _limit(request, "anp_info")
    try:
        items, failed = cliente.feature_info(keys, lat, lng, int(zoom))
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    return _json({"itens": items, "indisponiveis": failed})


@require_GET
@api_errors
def search(request: HttpRequest) -> JsonResponse:
    keys = _layer_keys(request, SEARCH_LAYERS, default=",".join(SEARCH_LAYERS))
    try:
        text = busca.clean_query(request.GET.get("q", ""))
    except busca.InvalidQuery as exc:
        raise ApiError(str(exc)) from None

    _limit(request, "anp_busca")
    try:
        results, failed = cliente.search(keys, text)
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    return _json({"resultados": results, "indisponiveis": failed})


@require_GET
@api_errors
def basin_fields(request: HttpRequest) -> JsonResponse:
    try:
        # Mesmas regras de texto da busca (tamanho e caracteres): o nome vai para o CQL
        busca.clean_query(request.GET.get("bacia", ""))
    except busca.InvalidQuery as exc:
        raise ApiError(f"Bacia inválida. {exc}") from None
    basin = request.GET["bacia"].strip()

    _limit(request, "anp_busca")
    try:
        results = cliente.basin_fields(basin)
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    return _json({"resultados": results, "indisponiveis": []})
