"""
Admin do assistente: documentos da base, trechos indexados, uso/custos e cache.

Uploads passam pela validação de segurança (extensão, tamanho, assinatura real do
arquivo) e pelos limites de páginas e caracteres antes de o texto ser extraído.
"""

from django import forms
from django.conf import settings
from django.contrib import admin
from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.core.security.uploads import validate_upload

from .knowledge import KnowledgeIndexer
from .knowledge.text import extract_document_text
from .models import AssistantCachedAnswer, AssistantUsage, KnowledgeChunk, KnowledgeDocument
from .services.usage import UsageLedger

ALLOWED_DOCUMENT_EXTENSIONS = (".pdf", ".txt", ".md")


class KnowledgeDocumentForm(forms.ModelForm):
    """Formulário do documento: extrai o texto do arquivo enviado (ou usa o texto colado)."""

    class Meta:
        model = KnowledgeDocument
        fields = ["titulo", "descricao", "arquivo", "texto", "link", "ativo"]

    def clean(self) -> dict:
        cleaned = super().clean()
        arquivo = cleaned.get("arquivo")
        if arquivo and "arquivo" in self.changed_data:
            try:
                extension = validate_upload(arquivo, ALLOWED_DOCUMENT_EXTENSIONS, settings.DOCUMENT_MAX_MB)
                texto = extract_document_text(arquivo, extension)
            except ValidationError as exc:
                raise ValidationError({"arquivo": exc.messages}) from exc
            if not texto:
                raise ValidationError(
                    {
                        "arquivo": "Não foi possível extrair texto do arquivo (PDF escaneado como imagem?). "
                        "Cole o conteúdo no campo Texto."
                    }
                )
            cleaned["texto"] = texto
        elif not cleaned.get("texto"):
            raise ValidationError("Envie um arquivo ou preencha o campo Texto.")
        return cleaned


@admin.register(KnowledgeDocument)
class KnowledgeDocumentAdmin(admin.ModelAdmin):
    form = KnowledgeDocumentForm
    list_display = ["titulo", "descricao", "ativo", "tamanho", "atualizado_em"]
    list_filter = ["ativo"]
    search_fields = ["titulo", "descricao", "texto"]

    @admin.display(description="Tamanho do texto")
    def tamanho(self, obj: KnowledgeDocument) -> str:
        return f"{len(obj.texto):,} caracteres".replace(",", ".")


@admin.register(KnowledgeChunk)
class KnowledgeChunkAdmin(admin.ModelAdmin):
    """Trechos são gerados pelo indexador: só leitura, com uma ação para reindexar."""

    list_display = ["title", "source_type", "url"]
    list_filter = ["source_type"]
    search_fields = ["title", "content"]
    readonly_fields = ["source_type", "source_key", "title", "content", "url"]
    actions = ["reindexar"]

    def has_add_permission(self, request) -> bool:
        return False

    @admin.action(description="Reindexar toda a base de conhecimento")
    def reindexar(self, request, queryset) -> None:
        total = KnowledgeIndexer().rebuild()
        self.message_user(request, f"Base de conhecimento indexada: {total} trechos.")


@admin.register(AssistantUsage)
class AssistantUsageAdmin(admin.ModelAdmin):
    """Histórico de uso (só leitura), com o gasto do mês no topo da lista."""

    list_display = ["criado_em", "status", "modelo", "motivo", "tokens_entrada", "tokens_saida", "custo_usd"]
    list_filter = ["status", "modelo", "motivo"]
    date_hierarchy = "criado_em"

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def changelist_view(self, request, extra_context=None):
        start_of_month = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        spent = UsageLedger().spent_since(start_of_month)
        limit = settings.ASSISTANT["MONTHLY_BUDGET_USD"]
        self.message_user(
            request,
            f"Gasto estimado neste mês: US$ {spent:.2f}"
            + (f" de US$ {limit:.2f} (teto da aplicação)." if limit else " (sem teto configurado)."),
        )
        return super().changelist_view(request, extra_context)


@admin.register(AssistantCachedAnswer)
class AssistantCachedAnswerAdmin(admin.ModelAdmin):
    list_display = ["pergunta", "usos", "criado_em"]
    search_fields = ["pergunta", "resposta"]
    readonly_fields = ["chave", "pergunta", "resposta", "fontes", "usos", "criado_em"]

    def has_add_permission(self, request) -> bool:
        return False
