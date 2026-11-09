"""
Admin do fórum das empresas: a equipe publica desafios direto e modera o que as empresas
enviam pelo site (aprovar, recusar com motivo). As participações são só de leitura.
"""

from django.contrib import admin
from django.utils import timezone

from apps.forum.models import Moderation

from .models import Etapa, Participacao, Publicacao


@admin.action(description="Aprovar e publicar")
def approve(modeladmin, request, queryset):
    queryset.filter(publicado_em__isnull=True).update(publicado_em=timezone.now())
    queryset.update(status=Moderation.PUBLICADO, motivo_moderacao="")


@admin.action(description="Recusar (preencha o motivo em cada item)")
def reject(modeladmin, request, queryset):
    queryset.update(status=Moderation.RECUSADO)


class EtapaInline(admin.TabularInline):
    model = Etapa
    extra = 1
    fields = ["titulo", "descricao", "prazo", "ordem"]


class ParticipacaoInline(admin.TabularInline):
    model = Participacao
    extra = 0
    can_delete = False
    fields = ["usuario", "criado_em", "resolucao_link", "enviada_em"]
    readonly_fields = fields

    def has_add_permission(self, request, obj=None) -> bool:
        return False


@admin.register(Publicacao)
class PublicacaoAdmin(admin.ModelAdmin):
    list_display = ["titulo", "tipo", "organizacao", "status", "prazo_entrega", "publicado_em"]
    list_filter = ["tipo", "status", "forma_envio"]
    search_fields = ["titulo", "resumo", "descricao", "organizacao"]
    date_hierarchy = "criado_em"
    readonly_fields = ["autor", "publicado_em", "criado_em", "atualizado_em"]
    fieldsets = [
        (None, {"fields": ["tipo", "titulo", "resumo", "descricao", "organizacao"]}),
        (
            "Desafio",
            {
                "fields": ["prazo_entrega", "forma_envio", "contato_envio", "instrucoes_envio"],
                "description": "Obrigatório para desafios; deixe em branco em publicações comuns.",
            },
        ),
        ("Moderação", {"fields": ["status", "motivo_moderacao", *readonly_fields]}),
    ]
    actions = [approve, reject]
    inlines = [EtapaInline, ParticipacaoInline]

    def save_model(self, request, obj, form, change):
        if not change and obj.autor_id is None:
            obj.autor = request.user
        super().save_model(request, obj, form, change)


@admin.register(Participacao)
class ParticipacaoAdmin(admin.ModelAdmin):
    list_display = ["desafio", "usuario", "criado_em", "enviada_em"]
    list_filter = ["desafio"]
    search_fields = ["desafio__titulo", "usuario__email"]
    readonly_fields = ["desafio", "usuario", "resolucao_link", "resolucao_texto", "enviada_em", "criado_em"]

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False
