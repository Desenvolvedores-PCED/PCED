"""
Utilitários HTTP compartilhados pelas views da API pública.

Centraliza duas regras de segurança que valem para toda rota que recebe JSON:
- só aceita `Content-Type: application/json` (bloqueia envios de formulários de outros
  sites, que o navegador manda sem a checagem de CORS);
- limita o tamanho do corpo (evita que alguém trave o servidor com requisições enormes).

Também padroniza o formato dos erros: {"error": "mensagem", "errors": {...}}. O campo
"errors" segue o formato dos formulários do Django, usado pelo cadastro RV.
"""

import functools
import json
import logging
from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse

from .security.rate_limit import RateLimitExceeded

security_log = logging.getLogger("security")


class ApiError(Exception):
    """
    Erro esperado de uma requisição (dado inválido, limite atingido...).

    As views levantam esta exceção e o decorator `api_errors` a transforma numa resposta
    JSON com o status HTTP certo — assim a regra de negócio não precisa montar respostas.
    """

    def __init__(self, message: str, status: int = 400, errors: dict | None = None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.errors = errors or {"__all__": [message]}


def json_error(message: str, status: int = 400, errors: dict | None = None) -> JsonResponse:
    """Resposta de erro no formato padrão da API."""
    return JsonResponse({"error": message, "errors": errors or {"__all__": [message]}}, status=status)


def parse_json_body(request: HttpRequest) -> dict:
    """
    Lê o corpo da requisição como um objeto JSON, com as checagens de segurança.

    Raises:
        ApiError: tipo de conteúdo errado (415), corpo grande demais (413) ou JSON inválido (400).
    """
    content_type = request.content_type or ""
    if content_type != "application/json":
        raise ApiError("Envie os dados em JSON (Content-Type: application/json).", status=415)

    if len(request.body) > settings.API_MAX_JSON_BYTES:
        raise ApiError("Requisição grande demais.", status=413)

    try:
        payload = json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError) as exc:
        raise ApiError("JSON inválido.") from exc

    if not isinstance(payload, dict):
        raise ApiError("O corpo da requisição deve ser um objeto JSON.")
    return payload


def api_errors(view: Callable[..., HttpResponse]) -> Callable[..., HttpResponse]:
    """
    Decorator que converte `ApiError` e `RateLimitExceeded` em respostas JSON.

    Limites estourados viram 429 com o cabeçalho Retry-After (quantos segundos esperar)
    e ficam registrados no log de segurança, sem dados pessoais.
    """

    @functools.wraps(view)
    def wrapper(request: HttpRequest, *args, **kwargs) -> HttpResponse:
        try:
            return view(request, *args, **kwargs)
        except RateLimitExceeded as exc:
            security_log.info("Limite de uso atingido: escopo=%s rota=%s", exc.scope, request.path)
            response = json_error(exc.message, status=429)
            response["Retry-After"] = str(exc.retry_after)
            return response
        except ApiError as exc:
            return json_error(exc.message, status=exc.status, errors=exc.errors)

    return wrapper


def csrf_failure(request: HttpRequest, reason: str = "") -> HttpResponse:
    """Falha de CSRF: JSON nas rotas da API, página padrão do Django no restante (admin)."""
    if request.path.startswith("/api/"):
        security_log.info("CSRF recusado: rota=%s motivo=%s", request.path, reason)
        return json_error("Sua sessão expirou. Recarregue a página e tente novamente.", status=403)
    from django.views.csrf import csrf_failure as default_failure

    return default_failure(request, reason)
