"""
Views das ações públicas dos visitantes.

Sobre CSRF: estas rotas são públicas e anônimas — não usam sessão nem cookie de login,
então não existe credencial do visitante que um site malicioso pudesse "pegar
emprestada" (o que o CSRF protege). A proteção é dispensada para o front-end poder
chamar a API de outra origem. Em troca, aceitamos só JSON (formulários de outros sites
não conseguem enviar JSON sem passar pelo CORS) e aplicamos limites de uso.
"""

from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from apps.core.http import api_errors, parse_json_body
from apps.core.security.client import client_fingerprint

from ..services import DemandInterestService, RegistrationService


@csrf_exempt
@require_POST
@api_errors
def rv_access(request: HttpRequest) -> JsonResponse:
    """Cadastro unificado da plataforma. Devolve 201 com o nome, o perfil e a versão do termo aceito."""
    payload = parse_json_body(request)
    registration = RegistrationService().register(payload, client_fingerprint(request))
    return JsonResponse(
        {
            "id": registration.id,
            "nome": registration.nome,
            "perfil": registration.get_categoria_display() or registration.perfil,
            "categoria": registration.categoria,
            "tipoConta": registration.tipo_conta,
            "termoVersao": registration.termo_versao,
        },
        status=201,
    )


@csrf_exempt
@require_POST
@api_errors
def demand_interest(request: HttpRequest, slug: str) -> JsonResponse:
    """Manifestação de interesse numa demanda de colaboração."""
    demand = DemandInterestService().register(slug, client_fingerprint(request))
    return JsonResponse({"id": demand.slug, "interessados": demand.interessados})
