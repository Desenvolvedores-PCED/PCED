"""
Views (controladores) de leitura do conteúdo.

As views são "finas": recebem a requisição, pedem os dados ao selector, pedem a
formatação ao presenter e devolvem a resposta. Nenhuma regra de negócio mora aqui.
"""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_GET

from ..presenters import SiteContentPresenter
from ..selectors import site_content


@require_GET
def health(request: HttpRequest) -> JsonResponse:
    """Verificação de saúde (usada por monitoramento e balanceadores)."""
    return JsonResponse({"status": "ok"})


@require_GET
def pced_data(request: HttpRequest) -> JsonResponse:
    """Todo o conteúdo exibido no site, numa única resposta (formato do antigo PCED_DATA)."""
    payload = SiteContentPresenter().present(site_content())
    return JsonResponse(payload, json_dumps_params={"ensure_ascii": False})
