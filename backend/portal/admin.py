from django import forms
from django.conf import settings
from django.contrib import admin
from django.db.models import Sum
from django.utils import timezone

from .knowledge import extract_document_text, rebuild_knowledge_base
from .models import (
    AcademicPaper,
    AssistantCachedAnswer,
    AssistantUsage,
    CollaborationDemand,
    DemandResponse,
    Field,
    KnowledgeChunk,
    KnowledgeDocument,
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


# ---------------------------------------------------------------------------
# Assistente de IA
# ---------------------------------------------------------------------------

ALLOWED_DOCUMENT_EXTENSIONS = (".pdf", ".txt", ".md")


class KnowledgeDocumentForm(forms.ModelForm):
    class Meta:
        model = KnowledgeDocument
        fields = "__all__"

    def clean(self):
        cleaned = super().clean()
        arquivo = cleaned.get("arquivo")
        if arquivo and "arquivo" in self.changed_data:
            if not arquivo.name.lower().endswith(ALLOWED_DOCUMENT_EXTENSIONS):
                raise forms.ValidationError({"arquivo": "Envie um arquivo PDF, TXT ou MD."})
            texto = extract_document_text(arquivo)
            if not texto:
                raise forms.ValidationError({
                    "arquivo": "Não foi possível extrair texto do arquivo (PDF escaneado como imagem?). "
                               "Cole o conteúdo no campo Texto.",
                })
            cleaned["texto"] = texto
        elif not cleaned.get("texto"):
            raise forms.ValidationError("Envie um arquivo ou preencha o campo Texto.")
        return cleaned


@admin.register(KnowledgeDocument)
class KnowledgeDocumentAdmin(admin.ModelAdmin):
    form = KnowledgeDocumentForm
    list_display = ["titulo", "descricao", "ativo", "tamanho", "atualizado_em"]
    list_filter = ["ativo"]
    search_fields = ["titulo", "descricao", "texto"]

    @admin.display(description="Tamanho do texto")
    def tamanho(self, obj):
        return f"{len(obj.texto):,} caracteres".replace(",", ".")


@admin.register(KnowledgeChunk)
class KnowledgeChunkAdmin(admin.ModelAdmin):
    list_display = ["title", "source_type", "url"]
    list_filter = ["source_type"]
    search_fields = ["title", "content"]
    readonly_fields = ["source_type", "source_key", "title", "content", "url"]
    actions = ["reindexar"]

    def has_add_permission(self, request):
        return False

    @admin.action(description="Reindexar toda a base de conhecimento")
    def reindexar(self, request, queryset):
        total = rebuild_knowledge_base()
        self.message_user(request, f"Base de conhecimento reindexada: {total} trechos.")


@admin.register(AssistantUsage)
class AssistantUsageAdmin(admin.ModelAdmin):
    list_display = ["criado_em", "status", "modelo", "motivo", "tokens_entrada", "tokens_saida", "custo_usd"]
    list_filter = ["status", "modelo", "motivo"]
    date_hierarchy = "criado_em"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def changelist_view(self, request, extra_context=None):
        inicio_mes = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        gasto = AssistantUsage.objects.filter(criado_em__gte=inicio_mes).aggregate(t=Sum("custo_usd"))["t"] or 0
        limite = settings.ASSISTANT["MONTHLY_BUDGET_USD"]
        self.message_user(
            request,
            f"Gasto estimado neste mês: US$ {gasto:.2f}"
            + (f" de US$ {limite:.2f} (teto da aplicação)." if limite else " (sem teto configurado)."),
        )
        return super().changelist_view(request, extra_context)


@admin.register(AssistantCachedAnswer)
class AssistantCachedAnswerAdmin(admin.ModelAdmin):
    list_display = ["pergunta", "usos", "criado_em"]
    search_fields = ["pergunta", "resposta"]
    readonly_fields = ["chave", "pergunta", "resposta", "fontes", "usos", "criado_em"]

    def has_add_permission(self, request):
        return False
