import json

from django.db.models import F
from django.http import JsonResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from . import assistant, serializers
from .forms import RVAccessRegistrationForm
from .models import (
    CollaborationDemand,
    Field,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)


@require_GET
def health(request):
    return JsonResponse({"status": "ok"})


@require_GET
def pced_data(request):
    """Todo o conteúdo do site em uma resposta, no formato do antigo PCED_DATA."""
    legal = (
        LegalInstrument.objects.filter(ativo=True).prefetch_related("artigos").first()
    )
    data = {
        "researchTeam": [serializers.member_to_dict(m) for m in ResearchMember.objects.all()],
        "sponsors": [serializers.sponsor_to_dict(s) for s in Sponsor.objects.all()],
        "fields": [
            serializers.field_to_dict(f)
            for f in Field.objects.prefetch_related("academic_papers")
        ],
        "thematicModules": [serializers.module_to_dict(m) for m in ThematicModule.objects.all()],
        "screeningTechnologies": [
            serializers.technology_to_dict(t) for t in ScreeningTechnology.objects.all()
        ],
        "regulatoryMilestones": [
            serializers.milestone_to_dict(m) for m in RegulatoryMilestone.objects.all()
        ],
        "collaborationDemands": [
            serializers.demand_to_dict(d)
            for d in CollaborationDemand.objects.prefetch_related("respostas")
        ],
        "legalInstrument": serializers.legal_to_dict(legal),
    }
    return JsonResponse(data, json_dumps_params={"ensure_ascii": False})


def _json_body(request):
    try:
        return json.loads(request.body or b"{}")
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None


# Os endpoints de escrita abaixo são públicos e anônimos (não usam sessão nem
# cookies de autenticação), então não há credencial ambiente a ser explorada
# por CSRF; a proteção é dispensada para permitir o front-end em outra origem.


@csrf_exempt
@require_POST
def rv_access(request):
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({"errors": {"__all__": ["JSON inválido."]}}, status=400)

    form = RVAccessRegistrationForm(payload)
    if not form.is_valid():
        return JsonResponse({"errors": form.errors}, status=400)

    registration = form.save()
    return JsonResponse(
        {"id": registration.id, "nome": registration.nome, "perfil": registration.perfil},
        status=201,
    )


@csrf_exempt
@require_POST
def demand_interest(request, slug):
    demand = get_object_or_404(CollaborationDemand, slug=slug)
    CollaborationDemand.objects.filter(pk=demand.pk).update(interessados=F("interessados") + 1)
    demand.refresh_from_db(fields=["interessados"])
    return JsonResponse({"id": demand.slug, "interessados": demand.interessados})


@require_GET
def assistant_config(request):
    """Informações para o chat: se a IA está ativa e se há CAPTCHA."""
    return JsonResponse({
        "iaAtiva": assistant.ai_configured(),
        "turnstileSiteKey": assistant.config()["TURNSTILE_SITE_KEY"],
    })


@csrf_exempt
@require_POST
def assistant_ask(request):
    """Pergunta ao assistente; a resposta chega em streaming (text/event-stream)."""
    payload = _json_body(request)
    if payload is None:
        return JsonResponse({"error": "JSON inválido."}, status=400)

    try:
        question, history, captcha = assistant.parse_request(payload)
        assistant.verify_captcha(captcha, request)
        cliente = assistant.client_id(request)
        assistant.check_rate_limits(cliente)
    except assistant.AssistantError as err:
        return JsonResponse({"error": err.message}, status=err.status)

    response = StreamingHttpResponse(
        assistant.stream_answer(question, history, cliente),
        content_type="text/event-stream; charset=utf-8",
    )
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"  # evita buffer em proxies como o nginx
    return response
