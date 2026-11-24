"""
Views do Agente Geológico.

A análise é pública e anônima, como os cadastros: sem sessão, então o CSRF é dispensado e a
rota aceita só JSON (ver apps/cadastros/api/views.py). Como cada análise custa CPU (milhares
de cenários simulados), análise e validação têm limite de uso por visitante.
"""

from django.conf import settings
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from apps.core.http import ApiError, api_errors, parse_json_body
from apps.core.security.client import client_fingerprint
from apps.core.security.rate_limit import RateLimit, RateLimiter

from ..parametros import validate_inputs

# O agente (numpy e modelos) é carregado só na primeira chamada destas rotas, não na
# inicialização do servidor: assim o Django sobe mais rápido depois que o Render "acorda".


def _json(payload: dict) -> JsonResponse:
    return JsonResponse(payload, json_dumps_params={"ensure_ascii": False})


@require_GET
def metadata(request: HttpRequest) -> JsonResponse:
    """Intervalos de treino, regras das tecnologias, notas de auditoria e o resumo do modelo."""
    from ..agente import metadata as agent_metadata

    return _json(agent_metadata())


@csrf_exempt
@require_POST
@api_errors
def analysis(request: HttpRequest) -> JsonResponse:
    """
    Analisa um reservatório. Corpo: {"entradas": {...}, "excluirId": "r84"}. O `excluirId`
    (opcional) tira um intervalo da própria base dos análogos ao analisá-lo.
    """
    RateLimiter("geoagent_analysis", RateLimit.parse(settings.RATE_LIMITS["geoagent_analysis"])).hit(
        client_fingerprint(request)
    )
    payload = parse_json_body(request)
    try:
        inputs = validate_inputs(payload.get("entradas", {}))
    except ValueError as exc:
        errors = exc.args[0] if exc.args and isinstance(exc.args[0], dict) else {}
        raise ApiError(
            "Dados do reservatório inválidos.", errors={k: [v] for k, v in errors.items()}
        ) from exc
    exclude = payload.get("excluirId")
    if exclude is not None and not isinstance(exclude, str):
        raise ApiError("excluirId deve ser texto.")
    from ..agente import default_agent

    return _json(default_agent().analyze(inputs, exclude_id=exclude))


@require_GET
@api_errors
def validation(request: HttpRequest, scenario: str) -> JsonResponse:
    """Validação deixa-um-fora de um cenário (dados escondidos de cada intervalo completo)."""
    from ..agente import VALIDATION_BY_ID, validation_report

    if scenario not in VALIDATION_BY_ID:
        raise ApiError("Cenário de validação desconhecido.", status=404)
    RateLimiter("geoagent_validation", RateLimit.parse(settings.RATE_LIMITS["geoagent_validation"])).hit(
        client_fingerprint(request)
    )
    return _json(validation_report(scenario))
