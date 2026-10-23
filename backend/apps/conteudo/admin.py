"""
Telas do admin para a equipe editar o conteúdo do site.

Cada `ModelAdmin` define o que aparece na listagem (list_display), os filtros e a busca.
"Inlines" permitem editar itens relacionados na mesma tela (ex.: os trabalhos acadêmicos
dentro do campo). Toda alteração salva aqui atualiza a base de conhecimento da IA
automaticamente (veja apps/assistente/signals.py).
"""

from django.contrib import admin

from .models import (
    AcademicPaper,
    CollaborationDemand,
    DemandResponse,
    Field,
    LegalArticle,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningParameter,
    ScreeningReference,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)


@admin.register(ResearchMember)
class ResearchMemberAdmin(admin.ModelAdmin):
    list_display = ["nome", "cargo", "area", "ordem"]
    list_editable = ["ordem"]
    search_fields = ["nome", "cargo", "area"]
    prepopulated_fields = {"slug": ["nome"]}


@admin.register(Sponsor)
class SponsorAdmin(admin.ModelAdmin):
    list_display = ["nome", "tag", "ordem"]
    list_editable = ["ordem"]
    search_fields = ["nome", "descricao"]


class AcademicPaperInline(admin.StackedInline):
    """Trabalhos acadêmicos editados dentro da tela do campo."""

    model = AcademicPaper
    extra = 0


@admin.register(Field)
class FieldAdmin(admin.ModelAdmin):
    list_display = ["nome", "tipo", "metodo_elevacao", "operador", "rv_disponivel", "ordem"]
    list_filter = ["tipo", "metodo_elevacao", "rv_disponivel"]
    list_editable = ["ordem"]
    search_fields = ["nome", "operador", "municipio"]
    prepopulated_fields = {"slug": ["nome"]}
    inlines = [AcademicPaperInline]


@admin.register(ThematicModule)
class ThematicModuleAdmin(admin.ModelAdmin):
    list_display = ["titulo", "ordem"]
    list_editable = ["ordem"]
    search_fields = ["titulo", "resumo"]


@admin.register(ScreeningTechnology)
class ScreeningTechnologyAdmin(admin.ModelAdmin):
    list_display = ["nome", "tag", "maturidade_nivel", "potencial_bacia", "ordem"]
    list_editable = ["ordem"]

    @admin.display(description="Maturidade (ESTMAP)")
    def maturidade_nivel(self, obj: ScreeningTechnology) -> str:
        return obj.maturidade.get("nivel", "-")


@admin.register(ScreeningParameter)
class ScreeningParameterAdmin(admin.ModelAdmin):
    """Catálogo de parâmetros do método (os limiares ficam nas regras de cada tecnologia)."""

    list_display = ["nome", "tema", "tipo", "unidade", "origem", "ordem"]
    list_filter = ["tema", "tipo"]
    list_editable = ["ordem"]
    search_fields = ["nome", "slug"]


@admin.register(ScreeningReference)
class ScreeningReferenceAdmin(admin.ModelAdmin):
    list_display = ["slug", "citacao", "ordem"]
    list_editable = ["ordem"]
    search_fields = ["slug", "citacao"]


@admin.register(RegulatoryMilestone)
class RegulatoryMilestoneAdmin(admin.ModelAdmin):
    list_display = ["fase", "titulo", "prazo_medio", "ordem"]
    list_editable = ["ordem"]


class DemandResponseInline(admin.TabularInline):
    """Propostas recebidas, editadas dentro da tela da demanda."""

    model = DemandResponse
    extra = 0


@admin.register(CollaborationDemand)
class CollaborationDemandAdmin(admin.ModelAdmin):
    list_display = ["titulo", "categoria", "status", "interessados", "ordem"]
    list_editable = ["ordem"]
    search_fields = ["titulo", "autor", "descricao"]
    inlines = [DemandResponseInline]


class LegalArticleInline(admin.StackedInline):
    """Artigos editados dentro da tela do termo jurídico."""

    model = LegalArticle
    extra = 0


@admin.register(LegalInstrument)
class LegalInstrumentAdmin(admin.ModelAdmin):
    list_display = ["titulo", "versao", "ativo", "atualizado_em"]
    inlines = [LegalArticleInline]
