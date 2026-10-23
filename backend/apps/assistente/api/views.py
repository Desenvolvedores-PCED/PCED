"""
Views do assistente de IA (controladores finos: validam, aplicam as proteções e
delegam ao AssistantService).

Ordem das proteções em cada pergunta, da mais barata para a mais cara:
JSON válido e pequeno -> pergunta válida -> CAPTCHA -> limites do visitante -> IA.
A rota é pública e anônima, por isso dispensa CSRF (ver apps/cadastros/api/views.py).
"""

from django.conf import settings
from django.http import HttpRequest, JsonResponse, StreamingHttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from apps.core.http import ApiError, api_errors, parse_json_body
from apps.core.security.captcha import CaptchaError, get_captcha_verifier
from apps.core.security.client import client_fingerprint, get_client_ip

from ..llm import get_llm_client
from ..services import AssistantQuestion, AssistantRateLimits, AssistantService


@require_GET
def assistant_config(request: HttpRequest) -> JsonResponse:
    """Informações para o chat: se a IA está ativa e a chave pública do CAPTCHA (se houver)."""
    return JsonResponse(
        {
            "iaAtiva": get_llm_client().configured,
            "turnstileSiteKey": settings.ASSISTANT["TURNSTILE_SITE_KEY"],
        }
    )


@csrf_exempt
@require_POST
@api_errors
def assistant_ask(request: HttpRequest) -> StreamingHttpResponse:
    """Pergunta ao assistente; a resposta chega em streaming (text/event-stream)."""
    config = settings.ASSISTANT
    question = AssistantQuestion.from_payload(
        parse_json_body(request),
        max_chars=config["MAX_QUESTION_CHARS"],
        max_history_turns=config["MAX_HISTORY_TURNS"],
    )

    try:
        get_captcha_verifier().verify(question.captcha, get_client_ip(request))
    except CaptchaError as exc:
        raise ApiError(exc.message, status=exc.status) from exc

    client_key = client_fingerprint(request)
    AssistantRateLimits.from_settings(config).check(client_key)

    response = StreamingHttpResponse(
        AssistantService.from_settings().answer(question, client_key),
        content_type="text/event-stream; charset=utf-8",
    )
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"  # evita buffer em proxies como o nginx
    return response
