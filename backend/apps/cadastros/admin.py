"""
Admin dos cadastros dos visitantes.

Os registros são só de leitura no admin: eles representam o que o visitante enviou,
então não devem ser alterados pela equipe (integridade dos dados). A identidade do
cadastro é a categoria (perfil unificado); o tipo de conta é derivado dela.
"""

from django.contrib import admin

from .models import RVAccessRegistration


class GrupoDeCadastroFilter(admin.SimpleListFilter):
    """Agrupa as categorias em pessoa física, empresa e órgão público."""

    title = "grupo de cadastro"
    parameter_name = "grupo"

    def lookups(self, request, model_admin):
        return [
            ("pessoa_fisica", "Pessoa física"),
            ("empresa", "Empresa"),
            ("orgao_publico", "Órgão público"),
            ("sem_categoria", "Sem categoria (legado)"),
        ]

    def queryset(self, request, queryset):
        grupo = self.value()
        categoria = RVAccessRegistration.Categoria
        if grupo == "empresa":
            return queryset.filter(categoria=categoria.EMPRESA)
        if grupo == "orgao_publico":
            return queryset.filter(categoria=categoria.ORGAO_PUBLICO)
        if grupo == "pessoa_fisica":
            return queryset.filter(
                categoria__in=[
                    categoria.ESTUDANTE,
                    categoria.DOCENTE,
                    categoria.PESQUISADOR,
                    categoria.PROFISSIONAL,
                    categoria.OUTRO,
                ]
            )
        if grupo == "sem_categoria":
            return queryset.filter(categoria="")
        return queryset


@admin.register(RVAccessRegistration)
class RVAccessRegistrationAdmin(admin.ModelAdmin):
    list_display = ["nome", "email", "instituicao", "categoria", "tipo_conta", "origem", "criado_em"]
    list_filter = [GrupoDeCadastroFilter, "categoria", "tipo_conta", "origem", "termo_versao"]
    search_fields = ["nome", "email", "instituicao"]
    date_hierarchy = "criado_em"
    list_per_page = 50

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False
