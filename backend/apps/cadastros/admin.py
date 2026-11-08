"""
Admin dos cadastros dos visitantes.

Os registros são só de leitura no admin: eles representam o que o visitante enviou,
então não devem ser alterados pela equipe (integridade dos dados).
"""

from django.contrib import admin

from .models import RVAccessRegistration


@admin.register(RVAccessRegistration)
class RVAccessRegistrationAdmin(admin.ModelAdmin):
    list_display = [
        "nome",
        "email",
        "instituicao",
        "tipo_conta",
        "categoria",
        "termo_versao",
        "origem",
        "criado_em",
    ]
    list_filter = ["tipo_conta", "categoria", "perfil", "origem", "termo_versao"]
    search_fields = ["nome", "email", "instituicao"]
    date_hierarchy = "criado_em"

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False
