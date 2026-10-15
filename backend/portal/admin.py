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
    RVAccessRegistration,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)


@admin.register(ResearchMember)
class ResearchMemberAdmin(admin.ModelAdmin):
    list_display = ["nome", "cargo", "area", "ordem"]
    list_editable = ["ordem"]
    prepopulated_fields = {"slug": ["nome"]}


@admin.register(Sponsor)
class SponsorAdmin(admin.ModelAdmin):
    list_display = ["nome", "tag", "ordem"]
    list_editable = ["ordem"]


class AcademicPaperInline(admin.StackedInline):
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


@admin.register(ScreeningTechnology)
class ScreeningTechnologyAdmin(admin.ModelAdmin):
    list_display = ["nome", "tag", "potencial_bacia", "ordem"]
    list_editable = ["ordem"]


@admin.register(RegulatoryMilestone)
class RegulatoryMilestoneAdmin(admin.ModelAdmin):
    list_display = ["fase", "titulo", "prazo_medio", "ordem"]
    list_editable = ["ordem"]


class DemandResponseInline(admin.TabularInline):
    model = DemandResponse
    extra = 0


@admin.register(CollaborationDemand)
class CollaborationDemandAdmin(admin.ModelAdmin):
    list_display = ["titulo", "categoria", "status", "interessados", "ordem"]
    list_editable = ["ordem"]
    inlines = [DemandResponseInline]


class LegalArticleInline(admin.StackedInline):
    model = LegalArticle
    extra = 0


@admin.register(LegalInstrument)
class LegalInstrumentAdmin(admin.ModelAdmin):
    list_display = ["titulo", "versao", "ativo", "atualizado_em"]
    inlines = [LegalArticleInline]


@admin.register(RVAccessRegistration)
class RVAccessRegistrationAdmin(admin.ModelAdmin):
    list_display = ["nome", "email", "instituicao", "perfil", "origem", "criado_em"]
    list_filter = ["perfil", "origem"]
    search_fields = ["nome", "email", "instituicao"]
    readonly_fields = ["criado_em"]
