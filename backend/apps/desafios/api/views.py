"""
Rotas do fórum das empresas, montadas em /api/desafios/.

Leitura é pública (só o que a moderação publicou). Publicar, participar e enviar resolução
exigem conta logada e token CSRF, como as demais rotas da conta.
"""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.core.http import ApiError, api_errors, parse_json_body
from apps.core.security.client import client_fingerprint

from ..services import ChallengeService, summary


def _account(request: HttpRequest):
    """Conta do site logada (ou None). A equipe publica e modera pelo admin."""
    user = request.user
    return user if user.is_authenticated and not user.is_staff else None


def _require_account(request: HttpRequest):
    user = _account(request)
    if user is None:
        raise ApiError("Entre na sua conta para participar dos desafios.", status=401)
    return user


def _page(value: str | None) -> int:
    try:
        return max(1, int(value or 1))
    except ValueError:
        return 1


@require_GET
@api_errors
def panel(request: HttpRequest) -> JsonResponse:
    """Painel público da página inicial (sem dados de conta; pode ficar em cache)."""
    return JsonResponse(ChallengeService().panel())


@never_cache
@csrf_protect
@require_http_methods(["GET", "POST"])
@api_errors
def publications(request: HttpRequest) -> JsonResponse:
    service = ChallengeService()
    if request.method == "POST":
        user = _require_account(request)
        pub = service.create(user, parse_json_body(request), client_fingerprint(request))
        return JsonResponse({"publicacao": summary(pub)}, status=201)
    data = service.list_publications(
        _account(request),
        request.GET.get("tipo", ""),
        request.GET.get("situacao", ""),
        _page(request.GET.get("pagina")),
    )
    return JsonResponse(data)


@never_cache
@require_GET
@api_errors
def detail(request: HttpRequest, pub_id: int) -> JsonResponse:
    return JsonResponse({"publicacao": ChallengeService().get(_account(request), pub_id)})


@csrf_protect
@require_POST
@api_errors
def join(request: HttpRequest, pub_id: int) -> JsonResponse:
    user = _require_account(request)
    ChallengeService().join(user, pub_id, client_fingerprint(request))
    return JsonResponse({"participando": True})


@csrf_protect
@require_POST
@api_errors
def submit(request: HttpRequest, pub_id: int) -> JsonResponse:
    user = _require_account(request)
    participation = ChallengeService().submit(
        user, pub_id, parse_json_body(request), client_fingerprint(request)
    )
    return JsonResponse({"enviadaEm": participation.enviada_em.isoformat()})
