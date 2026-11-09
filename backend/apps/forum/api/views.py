"""
Rotas dos fóruns, montadas em /api/forum/.

Leitura é pública (só o que foi publicado pela mediação). Publicar exige conta logada e
token CSRF, como as demais rotas da conta.
"""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_http_methods, require_POST

from apps.core.http import ApiError, api_errors, parse_json_body
from apps.core.security.client import client_fingerprint

from ..services import ForumService, topic_summary


def _account(request: HttpRequest):
    """Conta do site logada (ou None). A equipe modera pelo admin, não publica pelo site."""
    user = request.user
    return user if user.is_authenticated and not user.is_staff else None


def _require_account(request: HttpRequest):
    user = _account(request)
    if user is None:
        raise ApiError("Entre na sua conta para participar dos fóruns.", status=401)
    return user


def _page(value: str | None) -> int:
    try:
        return max(1, int(value or 1))
    except ValueError:
        return 1


@never_cache
@csrf_protect
@require_http_methods(["GET", "POST"])
@api_errors
def topics(request: HttpRequest) -> JsonResponse:
    service = ForumService()
    if request.method == "POST":
        user = _require_account(request)
        topic = service.create_topic(user, parse_json_body(request), client_fingerprint(request))
        return JsonResponse({"topico": topic_summary(topic)}, status=201)
    data = service.list_topics(
        _account(request), request.GET.get("categoria", ""), _page(request.GET.get("pagina"))
    )
    return JsonResponse(data)


@never_cache
@api_errors
def topic_detail(request: HttpRequest, topic_id: int) -> JsonResponse:
    return JsonResponse({"topico": ForumService().get_topic(_account(request), topic_id)})


@csrf_protect
@require_POST
@api_errors
def replies(request: HttpRequest, topic_id: int) -> JsonResponse:
    user = _require_account(request)
    reply = ForumService().create_reply(user, topic_id, parse_json_body(request), client_fingerprint(request))
    return JsonResponse({"resposta": {"id": reply.pk, "status": reply.status}}, status=201)
