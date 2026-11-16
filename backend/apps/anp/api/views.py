"""
Views das camadas da ANP.

GET /api/anp/info/?camadas=pocos,campos&lat=-12.46&lng=-38.49&zoom=13
devolve o que as camadas ligadas têm no ponto clicado. Pública e só leitura, mas cada clique
gera consultas a um servidor de terceiros, por isso tem limite de uso por visitante.
"""

import math

from django.conf import settings
from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from apps.core.http import ApiError, api_errors
from apps.core.security.client import client_fingerprint
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .. import cliente
from ..camadas import LAYERS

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


@require_GET
@api_errors
def feature_info(request: HttpRequest) -> JsonResponse:
    raw_keys = [k for k in request.GET.get("camadas", "").split(",") if k]
    keys = list(dict.fromkeys(raw_keys))  # sem repetidos, na ordem pedida
    if not keys:
        raise ApiError("Informe ao menos uma camada.")
    if any(k not in LAYERS for k in keys):
        raise ApiError("Camada desconhecida.")

    lat = _number(request, "lat", *LAT_RANGE)
    lng = _number(request, "lng", *LNG_RANGE)
    zoom = _number(request, "zoom", *ZOOM_RANGE)
    if zoom != int(zoom):
        raise ApiError("zoom deve ser inteiro.")

    RateLimiter("anp_info", RateLimit.parse(settings.RATE_LIMITS["anp_info"])).hit(
        client_fingerprint(request)
    )
    try:
        items, failed = cliente.feature_info(keys, lat, lng, int(zoom))
    except cliente.AnpUnavailable:
        raise ApiError("O servidor da ANP não respondeu. Tente de novo em instantes.", status=502) from None
    return JsonResponse(
        {"itens": items, "indisponiveis": failed, "fonte": "ANP / GeoMaps"},
        json_dumps_params={"ensure_ascii": False},
    )
