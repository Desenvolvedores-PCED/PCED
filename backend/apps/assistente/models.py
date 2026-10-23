"""
Modelos do assistente de IA.

As tabelas mantêm o nome original do app "portal" (Meta.db_table), assim a
reorganização do código não precisou mover nenhum dado no banco.
"""

from django.contrib.postgres.indexes import GinIndex
from django.contrib.postgres.search import SearchVectorField
from django.db import models

from apps.core.security.uploads import RandomUploadPath


class KnowledgeDocument(models.Model):
    """Documento reunido pela equipe (artigo, relatório, transcrição...) para o assistente consultar."""

    titulo = models.CharField(max_length=300)
    descricao = models.CharField(
        max_length=300, blank=True, help_text="Origem ou observação (ex.: autor, ano, instituição)"
    )
    arquivo = models.FileField(
        # Nome aleatório no disco: um nome de arquivo malicioso nunca vira caminho
        upload_to=RandomUploadPath("base_conhecimento"),
        blank=True,
        help_text="PDF, TXT ou MD. O texto é extraído automaticamente ao salvar.",
    )
    texto = models.TextField(
        blank=True, help_text="Conteúdo do documento. Preenchido pelo arquivo ou colado aqui."
    )
    link = models.URLField(blank=True, help_text="Endereço público do documento, se houver")
    ativo = models.BooleanField(default=True, help_text="Só documentos ativos entram na base da IA")
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "portal_knowledgedocument"
        ordering = ["-atualizado_em"]
        verbose_name = "documento da base de conhecimento"
        verbose_name_plural = "documentos da base de conhecimento"

    def __str__(self) -> str:
        return self.titulo


class KnowledgeChunk(models.Model):
    """
    Trecho pesquisável da base de conhecimento.

    Gerado pelo KnowledgeIndexer a partir do conteúdo do site e dos documentos; não é
    editado à mão. `search_vector` guarda o índice de busca textual em português.
    """

    source_type = models.CharField(max_length=40, db_index=True)
    source_key = models.CharField(max_length=200, unique=True)
    title = models.CharField(max_length=300)
    content = models.TextField()
    url = models.CharField(max_length=500, blank=True, help_text="Onde o conteúdo aparece")
    search_vector = SearchVectorField(null=True, editable=False)

    class Meta:
        db_table = "portal_knowledgechunk"
        ordering = ["source_type", "title"]
        indexes = [GinIndex(fields=["search_vector"], name="knowledge_search_idx")]
        verbose_name = "trecho da base de conhecimento"
        verbose_name_plural = "trechos da base de conhecimento"

    def __str__(self) -> str:
        return self.title


class AssistantUsage(models.Model):
    """Uma pergunta feita ao assistente: base do teto de orçamento e do limite por visitante."""

    class Status(models.TextChoices):
        OK = "ok", "Respondida pela IA"
        CACHE = "cache", "Resposta reaproveitada"
        DEGRADED = "degraded", "Só trechos da base (IA indisponível)"
        REFUSED = "refused", "Recusada pelo modelo"

    criado_em = models.DateTimeField(auto_now_add=True, db_index=True)
    cliente = models.CharField(max_length=64, db_index=True, help_text="Hash do IP (não guarda o IP)")
    modelo = models.CharField(max_length=60, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices)
    motivo = models.CharField(max_length=60, blank=True, help_text="Motivo quando a IA não respondeu")
    tokens_entrada = models.PositiveIntegerField(default=0)
    tokens_saida = models.PositiveIntegerField(default=0)
    custo_usd = models.DecimalField(max_digits=10, decimal_places=6, default=0)

    class Meta:
        db_table = "portal_assistantusage"
        ordering = ["-criado_em"]
        verbose_name = "uso do assistente"
        verbose_name_plural = "uso do assistente"

    def __str__(self) -> str:
        return f"{self.criado_em:%d/%m/%Y %H:%M} — {self.get_status_display()}"


class AssistantCachedAnswer(models.Model):
    """Resposta já gerada para uma pergunta repetida (sem histórico), reaproveitada sem custo."""

    chave = models.CharField(max_length=64, unique=True)
    pergunta = models.TextField()
    resposta = models.TextField()
    fontes = models.JSONField(default=list)
    usos = models.PositiveIntegerField(default=0)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "portal_assistantcachedanswer"
        ordering = ["-criado_em"]
        verbose_name = "resposta em cache"
        verbose_name_plural = "respostas em cache"

    def __str__(self) -> str:
        return self.pergunta[:80]
