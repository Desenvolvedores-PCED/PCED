"""
Rotas das contas do site (login com senha), montadas em /api/conta/.

Diferente das rotas anônimas, aqui existe uma credencial (o cookie de sessão), então o
CSRF fica LIGADO: o site busca o token em GET /api/conta/csrf/ e o envia no cabeçalho
X-CSRFToken de cada POST.
"""

from django.http import HttpRequest, JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.core.http import ApiError, api_errors, parse_json_body
from apps.core.security.client import client_fingerprint

from ..accounts import AccountService, account_payload


def _require_login(request: HttpRequest) -> None:
    if not request.user.is_authenticated or request.user.is_staff:
        raise ApiError("Entre na sua conta para continuar.", status=401)


@never_cache
@require_GET
@ensure_csrf_cookie
def csrf(request: HttpRequest) -> JsonResponse:
    """Token CSRF para os envios seguintes (o cookie é HttpOnly, por isso vem no corpo)."""
    return JsonResponse({"csrfToken": get_token(request)})


@never_cache
@require_GET
def me(request: HttpRequest) -> JsonResponse:
    """Conta logada nesta sessão, ou {"conta": null}."""
    user = request.user if not request.user.is_staff else None
    return JsonResponse({"conta": account_payload(user) if user else None})


@csrf_protect
@require_POST
@api_errors
def register(request: HttpRequest) -> JsonResponse:
    payload = parse_json_body(request)
    AccountService().register(request, payload, client_fingerprint(request))
    return JsonResponse({"conta": account_payload(request.user)}, status=201)


@csrf_protect
@require_POST
@api_errors
def sign_in(request: HttpRequest) -> JsonResponse:
    payload = parse_json_body(request)
    user = AccountService().sign_in(request, payload)
    return JsonResponse({"conta": account_payload(user)})


@csrf_protect
@require_POST
@api_errors
def sign_out(request: HttpRequest) -> JsonResponse:
    AccountService().sign_out(request)
    return JsonResponse({"conta": None})


@never_cache
@csrf_protect
@require_http_methods(["GET", "POST"])
@api_errors
def progress(request: HttpRequest) -> JsonResponse:
    """GET: progresso salvo da conta. POST: substitui pelo progresso enviado (validado)."""
    _require_login(request)
    service = AccountService()
    if request.method == "POST":
        data = service.save_progress(request.user, parse_json_body(request))
    else:
        data = service.get_progress(request.user)
    return JsonResponse({"progresso": data})


@never_cache
@csrf_protect
@require_POST
@api_errors
def profile_update(request: HttpRequest) -> JsonResponse:
    """Edita os dados cadastrais da própria conta (e-mail e categoria não mudam)."""
    _require_login(request)
    conta = AccountService().update_profile(request.user, parse_json_body(request))
    return JsonResponse({"conta": conta})


@never_cache
@csrf_protect
@require_POST
@api_errors
def password_change(request: HttpRequest) -> JsonResponse:
    """Troca a senha da conta conferindo a senha atual; a sessão é encerrada depois."""
    _require_login(request)
    AccountService().change_password(request, request.user, parse_json_body(request))
    return JsonResponse({"ok": True})
