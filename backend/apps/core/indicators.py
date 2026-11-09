"""
Indicadores da plataforma para a equipe (página do admin) — Etapa 9.

Só números agregados: nenhum dado pessoal aparece aqui. Acesso restrito a quem pode ver os
cadastros (perfis Administrador e Desenvolvedor), dentro do login do admin (com 2FA).
"""

from datetime import timedelta

from django.contrib import admin
from django.contrib.auth.decorators import permission_required
from django.db.models import Count, Sum
from django.http import HttpRequest, HttpResponse
from django.template.response import TemplateResponse
from django.utils import timezone

from apps.assistente.models import AssistantUsage
from apps.cadastros.models import RVAccessRegistration
from apps.conteudo.models import CollaborationDemand, Field, ThematicModule

from .roles import INDICATORS_PERMISSION


def _labelled(rows, choices, key: str) -> list[dict]:
    labels = dict(choices)
    return [{"label": labels.get(row[key]) or "Não informado", "total": row["total"]} for row in rows]


@permission_required(INDICATORS_PERMISSION, raise_exception=True)
def indicators_view(request: HttpRequest) -> HttpResponse:
    registrations = RVAccessRegistration.objects.all()
    last_30 = timezone.now() - timedelta(days=30)
    context = {
        **admin.site.each_context(request),
        "title": "Indicadores da plataforma",
        "registrations_total": registrations.count(),
        "registrations_30d": registrations.filter(criado_em__gte=last_30).count(),
        "with_terms": registrations.exclude(termo_aceito_em=None).count(),
        "by_category": _labelled(
            registrations.values("categoria").annotate(total=Count("id")).order_by("-total"),
            RVAccessRegistration.Categoria.choices,
            "categoria",
        ),
        "by_account": _labelled(
            registrations.values("tipo_conta").annotate(total=Count("id")).order_by("-total"),
            RVAccessRegistration.TipoConta.choices,
            "tipo_conta",
        ),
        "by_origin": _labelled(
            registrations.values("origem").annotate(total=Count("id")).order_by("-total"),
            RVAccessRegistration.Origem.choices,
            "origem",
        ),
        "fields_total": Field.objects.count(),
        "modules_total": ThematicModule.objects.count(),
        "demands_total": CollaborationDemand.objects.count(),
        "demand_interest": CollaborationDemand.objects.aggregate(total=Sum("interessados"))["total"] or 0,
        "assistant_30d": AssistantUsage.objects.filter(criado_em__gte=last_30).count(),
    }
    return TemplateResponse(request, "core/indicadores.html", context)
