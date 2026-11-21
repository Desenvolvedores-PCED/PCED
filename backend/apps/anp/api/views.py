"""
Views das camadas da ANP (públicas e só leitura).

GET /api/anp/info/?camadas=pocos,campos&lat=-12.46&lng=-38.49&zoom=13
    o que as camadas ligadas têm no ponto clicado (cada item com o id do detalhe).
GET /api/anp/filtros/?camada=pocos&bacia=Recôncavo
    filtros da modalidade, com as opções de cada escolha na bacia, e a lista de bacias.
GET /api/anp/busca/?q=candeias&camadas=pocos,campos&pocos.categoria=pioneiro&bacia=Recôncavo
    resultados agrupados por modalidade, com total, paginação (pagina, limite) e foco opcional
    (foco=pocos: só os poços trazem itens; as outras modalidades trazem só o total).
GET /api/anp/item/?camada=pocos&id=0:120517
    detalhe completo de um item (todos os atributos + geometria).

O navegador nunca manda CQL nem nome de camada do GeoServer: tudo sai de filtros.py. Cada
chamada gera consultas a um servidor de terceiros, por isso há cache e limite de uso.
"""

import math

from django.conf import settings
from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from apps.core.http import ApiError, api_errors
from apps.core.security.client import client_fingerprint
from apps.core.security.rate_limit import RateLimit, RateLimiter

from .. import busca, cliente, filtros, reservatorios
from ..camadas import LAYERS
from ..filtros import MODALIDADES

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


def _basin(request: HttpRequest) -> str:
    """Bacia escolhida (padrão: settings.ANP_BACIA), com as mesmas regras de texto da busca."""
    raw = request.GET.get("bacia", "").strip() or settings.ANP_BACIA
    try:
        busca.clean_query(raw)
    except busca.InvalidQuery as exc:
        raise ApiError(f"Bacia inválida. {exc}") from None
    return raw


def _modalidade(request: HttpRequest) -> filtros.Modalidade:
    mod = MODALIDADES.get(request.GET.get("camada", ""))
    if not mod:
        raise ApiError("Modalidade desconhecida.")
    return mod


SEARCH_PARAMS = {"q", "camadas", "bacia", "pagina", "limite", "foco"}


@require_GET
@api_errors
def search(request: HttpRequest) -> JsonResponse:
    try:
        mods = filtros.parse_modalidades(request.GET.get("camadas", ""))
        filters = filtros.parse_filters(request.GET, SEARCH_PARAMS)
        page, limit = filtros.parse_page(request.GET)
    except filtros.InvalidFilter as exc:
        raise ApiError(str(exc)) from None
    focus = request.GET.get("foco") or None
    if focus and focus not in mods:
        raise ApiError("foco deve ser uma das modalidades pedidas.")
    raw_text = request.GET.get("q", "")
    try:
        text = busca.clean_query(raw_text) if raw_text.strip() else None
    except busca.InvalidQuery as exc:
        raise ApiError(str(exc)) from None
    basin = _basin(request)

    _limit(request, "anp_busca")
    # Reservatório/formação: não existe na ANP; vem do conteúdo do site (ver reservatorios.py)
    reservoir = reservatorios.fields_by_formation(text) if text and "campos" in mods else {}
    try:
        groups, failed = cliente.search(
            mods,
            text=text,
            filters=filters,
            basin=basin,
            page=page,
            limit=limit,
            focus=focus,
            reservoir=reservoir,
        )
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    return _json({"grupos": groups, "indisponiveis": failed, "bacia": basin})


@require_GET
@api_errors
def filters(request: HttpRequest) -> JsonResponse:
    mod = _modalidade(request)
    basin = _basin(request)
    _limit(request, "anp_filtros")
    try:
        options = cliente.filter_options(mod, basin)
        basins = cliente.basin_names()
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    items = []
    for f in mod.filtros:
        entry = {"chave": f.chave, "rotulo": f.rotulo, "tipo": f.tipo}
        if f.tipo == filtros.SUBCAMADA:
            entry["tipo"] = filtros.ESCOLHA
            entry["opcoes"] = [{"valor": v, "rotulo": r} for v, r in f.opcoes]
        elif f.tipo == filtros.ESCOLHA:
            entry["opcoes"] = options.get(f.chave, [])
        elif f.tipo in (filtros.NUMERO, filtros.DATA):
            entry["min"], entry["max"] = f.faixa
        items.append(entry)
    return _json(
        {
            "camada": mod.chave,
            "rotulo": mod.rotulo,
            "bacia": basin,
            "filtros": items,
            "bacias": basins,
        }
    )


@require_GET
@api_errors
def item(request: HttpRequest) -> JsonResponse:
    mod = _modalidade(request)
    try:
        index, sub, value = filtros.parse_item_id(mod, request.GET.get("id", ""))
    except filtros.InvalidFilter as exc:
        raise ApiError(str(exc)) from None
    _limit(request, "anp_item")
    try:
        found = cliente.item(mod, index, sub, value)
    except cliente.NotFound:
        raise ApiError("Item não encontrado na ANP.", status=404) from None
    except cliente.AnpUnavailable:
        raise ApiError(ANP_DOWN, status=502) from None
    return _json({"item": found})
