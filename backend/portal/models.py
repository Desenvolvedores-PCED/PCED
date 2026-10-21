"""
Modelos do conteúdo da Plataforma PCED e do Grupo de Pesquisa.

Cada modelo corresponde a uma seção que antes vivia em `assets/js/data.js`.
Estruturas aninhadas que são apenas exibidas (dados do BI da ANP, logística,
mídia) ficam em campos JSON; o que tem identidade própria virou tabela.
"""

from django.contrib.postgres.indexes import GinIndex
from django.contrib.postgres.search import SearchVectorField
from django.db import models


class OrderedModel(models.Model):
    ordem = models.PositiveIntegerField(default=0, db_index=True)

    class Meta:
        abstract = True
        ordering = ["ordem", "id"]


class ResearchMember(OrderedModel):
    slug = models.SlugField(unique=True)
    nome = models.CharField(max_length=200)
    cargo = models.CharField(max_length=200)
    instituicao = models.CharField(max_length=300)
    bio = models.TextField()
    area = models.CharField(max_length=200)

    class Meta(OrderedModel.Meta):
        verbose_name = "membro da equipe"
        verbose_name_plural = "membros da equipe"

    def __str__(self):
        return self.nome


class Sponsor(OrderedModel):
    nome = models.CharField(max_length=200, unique=True)
    descricao = models.CharField(max_length=300)
    tag = models.CharField(max_length=100, blank=True)

    class Meta(OrderedModel.Meta):
        verbose_name = "patrocinador"
        verbose_name_plural = "patrocinadores"

    def __str__(self):
        return self.nome


class Field(OrderedModel):
    class Tipo(models.TextChoices):
        OLEO = "oleo", "Óleo"
        GAS = "gas", "Gás Natural"
        TRANSICAO = "transicao", "CCUS / Transição"
        OPC = "opc", "Oferta Permanente"

    slug = models.SlugField(unique=True)
    nome = models.CharField(max_length=200)
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    metodo_elevacao = models.CharField(max_length=50)
    metodo_nome = models.CharField(max_length=200)
    operador = models.CharField(max_length=200)
    municipio = models.CharField(max_length=200)
    status = models.CharField(max_length=200)
    formacoes = models.CharField(max_length=200)
    map_x = models.FloatField(help_text="Coordenada X no viewBox 800x700 do mapa SVG")
    map_y = models.FloatField(help_text="Coordenada Y no viewBox 800x700 do mapa SVG")
    anp_data = models.JSONField(default=dict, blank=True, help_text="Métricas do BI da ANP")
    logistica = models.JSONField(default=dict, blank=True)
    midia = models.JSONField(default=dict, blank=True, help_text="Entrevistas, depoimentos e notícias")
    rv_disponivel = models.BooleanField(default=False)
    rv_tipo = models.CharField(max_length=300, blank=True)

    class Meta(OrderedModel.Meta):
        verbose_name = "campo"
        verbose_name_plural = "campos"

    def __str__(self):
        return self.nome


class AcademicPaper(OrderedModel):
    field = models.ForeignKey(Field, on_delete=models.CASCADE, related_name="academic_papers")
    titulo = models.CharField(max_length=400)
    tipo = models.CharField(max_length=200)
    autor = models.CharField(max_length=300)
    ano = models.PositiveIntegerField()
    instituicao = models.CharField(max_length=300)
    resumo = models.TextField()
    link = models.CharField(max_length=500, blank=True, default="#")

    class Meta(OrderedModel.Meta):
        verbose_name = "trabalho acadêmico"
        verbose_name_plural = "trabalhos acadêmicos"

    def __str__(self):
        return self.titulo


class ThematicModule(OrderedModel):
    slug = models.SlugField(unique=True)
    titulo = models.CharField(max_length=200)
    icone = models.CharField(max_length=50, blank=True)
    resumo = models.TextField()
    topicos = models.JSONField(default=list, blank=True)

    class Meta(OrderedModel.Meta):
        verbose_name = "módulo temático"
        verbose_name_plural = "módulos temáticos"

    def __str__(self):
        return self.titulo


class ScreeningTechnology(OrderedModel):
    slug = models.SlugField(unique=True)
    nome = models.CharField(max_length=200)
    descricao = models.TextField()
    tag = models.CharField(max_length=100)
    potencial_bacia = models.CharField(max_length=200)
    cor = models.CharField(max_length=100, help_text="Cor CSS usada no radar, ex.: var(--color-emerald)")
    criterios_base = models.JSONField(default=dict, help_text="Notas 0–100 por critério do screening")
    data_gaps = models.JSONField(default=list, blank=True)

    class Meta(OrderedModel.Meta):
        verbose_name = "tecnologia de screening"
        verbose_name_plural = "tecnologias de screening"

    def __str__(self):
        return self.nome


class RegulatoryMilestone(OrderedModel):
    fase = models.CharField(max_length=200)
    titulo = models.CharField(max_length=300)
    prazo_medio = models.CharField(max_length=100)
    orgao = models.CharField(max_length=300)
    descricao = models.TextField()
    entregaveis = models.JSONField(default=list, blank=True)

    class Meta(OrderedModel.Meta):
        verbose_name = "rito regulatório"
        verbose_name_plural = "ritos regulatórios"

    def __str__(self):
        return f"{self.fase} — {self.titulo}"


class CollaborationDemand(OrderedModel):
    slug = models.SlugField(unique=True)
    titulo = models.CharField(max_length=300)
    autor = models.CharField(max_length=300)
    categoria = models.CharField(max_length=200)
    status = models.CharField(max_length=100)
    descricao = models.TextField()
    interessados = models.PositiveIntegerField(default=0)

    class Meta(OrderedModel.Meta):
        verbose_name = "demanda de colaboração"
        verbose_name_plural = "demandas de colaboração"

    def __str__(self):
        return self.titulo


class DemandResponse(OrderedModel):
    demand = models.ForeignKey(CollaborationDemand, on_delete=models.CASCADE, related_name="respostas")
    de = models.CharField(max_length=200)
    proposta = models.TextField()

    class Meta(OrderedModel.Meta):
        verbose_name = "resposta à demanda"
        verbose_name_plural = "respostas às demandas"

    def __str__(self):
        return f"{self.de} → {self.demand}"


class LegalInstrument(models.Model):
    titulo = models.CharField(max_length=300)
    versao = models.CharField(max_length=100)
    ativo = models.BooleanField(default=True, help_text="O termo ativo mais recente é exibido no site")
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-atualizado_em"]
        verbose_name = "termo jurídico"
        verbose_name_plural = "termos jurídicos"

    def __str__(self):
        return f"{self.titulo} ({self.versao})"


class LegalArticle(OrderedModel):
    instrument = models.ForeignKey(LegalInstrument, on_delete=models.CASCADE, related_name="artigos")
    num = models.CharField(max_length=200)
    texto = models.TextField()

    class Meta(OrderedModel.Meta):
        verbose_name = "artigo"
        verbose_name_plural = "artigos"

    def __str__(self):
        return self.num


class RVAccessRegistration(models.Model):
    """Cadastro feito pelo formulário de acesso aos ambientes em RV."""

    class Perfil(models.TextChoices):
        ESTUDANTE = "Estudante/Docente", "Estudante ou Docente"
        OPERADOR = "Operador Independente", "Operador Independente (Indústria)"
        PESQUISADOR = "Pesquisador P&D", "Pesquisador de Centro de P&D"
        FORNECEDOR = "Fornecedor", "Fornecedor de Bens e Serviços"
        REGULADOR = "Regulador", "Órgão Público / Regulador (ANP)"

    nome = models.CharField(max_length=200)
    email = models.EmailField()
    instituicao = models.CharField(max_length=200)
    perfil = models.CharField(max_length=50, choices=Perfil.choices, default=Perfil.ESTUDANTE)
    origem = models.CharField(max_length=50, blank=True, help_text="Página onde o cadastro foi feito")
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em"]
        verbose_name = "cadastro de acesso RV"
        verbose_name_plural = "cadastros de acesso RV"

    def __str__(self):
        return f"{self.nome} <{self.email}>"


# ---------------------------------------------------------------------------
# Assistente de IA (RAG)
# ---------------------------------------------------------------------------


class KnowledgeDocument(models.Model):
    """Documento reunido pela equipe (artigo, relatório, transcrição...) para o assistente consultar."""

    titulo = models.CharField(max_length=300)
    descricao = models.CharField(
        max_length=300, blank=True, help_text="Origem ou observação (ex.: autor, ano, instituição)"
    )
    arquivo = models.FileField(
        upload_to="base_conhecimento/",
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
        ordering = ["-atualizado_em"]
        verbose_name = "documento da base de conhecimento"
        verbose_name_plural = "documentos da base de conhecimento"

    def __str__(self):
        return self.titulo


class KnowledgeChunk(models.Model):
    """
    Trecho pesquisável da base de conhecimento.

    Gerado por portal.knowledge.rebuild_knowledge_base() a partir do conteúdo do
    site e dos documentos; não é editado à mão.
    """

    source_type = models.CharField(max_length=40, db_index=True)
    source_key = models.CharField(max_length=200, unique=True)
    title = models.CharField(max_length=300)
    content = models.TextField()
    url = models.CharField(max_length=500, blank=True, help_text="Onde o conteúdo aparece")
    search_vector = SearchVectorField(null=True, editable=False)

    class Meta:
        ordering = ["source_type", "title"]
        indexes = [GinIndex(fields=["search_vector"], name="knowledge_search_idx")]
        verbose_name = "trecho da base de conhecimento"
        verbose_name_plural = "trechos da base de conhecimento"

    def __str__(self):
        return self.title


class AssistantUsage(models.Model):
    """Uma pergunta feita ao assistente: base do teto de orçamento e do limite por usuário."""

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
        ordering = ["-criado_em"]
        verbose_name = "uso do assistente"
        verbose_name_plural = "uso do assistente"

    def __str__(self):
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
        ordering = ["-criado_em"]
        verbose_name = "resposta em cache"
        verbose_name_plural = "respostas em cache"

    def __str__(self):
        return self.pergunta[:80]
