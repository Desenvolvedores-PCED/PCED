"""
Mediação dos fóruns no admin: aprovar, recusar (com motivo) e destacar contribuições.

O conteúdo enviado pela pessoa não é editável pela mediação — só o status, o motivo, o
destaque e a fixação. Assim o que aparece no site é sempre o que a pessoa escreveu.
"""

from django.contrib import admin

from .models import Moderation, Reply, Topic


@admin.action(description="Aprovar e publicar")
def approve(modeladmin, request, queryset):
    queryset.update(status=Moderation.PUBLICADO, motivo_moderacao="")


@admin.action(description="Recusar (preencha o motivo em cada item)")
def reject(modeladmin, request, queryset):
    queryset.update(status=Moderation.RECUSADO)


class ReplyInline(admin.TabularInline):
    model = Reply
    extra = 0
    fields = ["autor", "corpo", "status", "motivo_moderacao", "destaque", "criado_em"]
    readonly_fields = ["autor", "corpo", "criado_em"]


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ["titulo", "categoria", "autor", "status", "fixado", "criado_em"]
    list_filter = ["status", "categoria", "fixado"]
    search_fields = ["titulo", "corpo", "autor__email"]
    readonly_fields = ["titulo", "corpo", "categoria", "autor", "criado_em", "atualizado_em"]
    fields = [*readonly_fields, "status", "motivo_moderacao", "fixado"]
    actions = [approve, reject]
    inlines = [ReplyInline]

    def has_add_permission(self, request) -> bool:
        return False


@admin.register(Reply)
class ReplyAdmin(admin.ModelAdmin):
    list_display = ["topico", "autor", "status", "destaque", "criado_em"]
    list_filter = ["status", "destaque"]
    search_fields = ["corpo", "autor__email", "topico__titulo"]
    readonly_fields = ["topico", "corpo", "autor", "criado_em"]
    fields = [*readonly_fields, "status", "motivo_moderacao", "destaque"]
    actions = [approve, reject]

    def has_add_permission(self, request) -> bool:
        return False
