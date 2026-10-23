"""
Modelos do conteúdo editorial do site.

Cada classe é uma tabela que a equipe edita pelo admin e que o site exibe. Estruturas
que só são mostradas (dados do BI da ANP, logística, mídia) ficam em campos JSON; o que
tem identidade própria (trabalhos acadêmicos, artigos do termo) virou tabela relacionada.

Sobre `db_table`: estes modelos vieram do antigo app "portal". As tabelas mantêm o nome
original ("portal_...") para que a reorganização do código não precise mover dados.
"""

from django.db import models

from apps.core.models import OrderedModel


class ResearchMember(OrderedModel):
    """Integrante da equipe do grupo de pesquisa (aparece na página inicial)."""

    slug = models.SlugField(unique=True, help_text="Identificador curto e único (ex.: coord-1)")
    nome = models.CharField(max_length=200)
    cargo = models.CharField(max_length=200)
    instituicao = models.CharField(max_length=300)
    bio = models.TextField()
    area = models.CharField(max_length=200)

    class Meta(OrderedModel.Meta):
        db_table = "portal_researchmember"
        verbose_name = "membro da equipe"
        verbose_name_plural = "membros da equipe"

    def __str__(self) -> str:
        return self.nome


class Sponsor(OrderedModel):
    """Instituição parceira ou patrocinadora (faixa de parceiros da página inicial)."""

    nome = models.CharField(max_length=200, unique=True)
    descricao = models.CharField(max_length=300)
    tag = models.CharField(max_length=100, blank=True, help_text="Categoria, ex.: Academia, Fomento")

    class Meta(OrderedModel.Meta):
        db_table = "portal_sponsor"
        verbose_name = "patrocinador"
        verbose_name_plural = "patrocinadores"

    def __str__(self) -> str:
        return self.nome


class Field(OrderedModel):
    """
    Campo de petróleo/gás da Bacia do Recôncavo mostrado no mapa da plataforma.

    `map_x`/`map_y` posicionam o campo no mapa SVG atual (viewBox 800x700). Quando o mapa
    passar a vir do QGIS Server, a ligação será feita por um código do campo comum às
    duas bases.
    """

    class Tipo(models.TextChoices):
        OLEO = "oleo", "Óleo"
        GAS = "gas", "Gás Natural"
        TRANSICAO = "transicao", "CCUS / Transição"
        OPC = "opc", "Oferta Permanente"

    slug = models.SlugField(unique=True)
    nome = models.CharField(max_length=200)
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    metodo_elevacao = models.CharField(max_length=50, help_text="Código do método (BM, BCP, BCS, GasLift...)")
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
    rv_disponivel = models.BooleanField(default=False, help_text="Se há ambiente em RV para este campo")
    rv_tipo = models.CharField(max_length=300, blank=True)

    class Meta(OrderedModel.Meta):
        db_table = "portal_field"
        verbose_name = "campo"
        verbose_name_plural = "campos"

    def __str__(self) -> str:
        return self.nome


class AcademicPaper(OrderedModel):
    """Trabalho acadêmico (artigo, dissertação, TCC) ligado a um campo."""

    field = models.ForeignKey(Field, on_delete=models.CASCADE, related_name="academic_papers")
    titulo = models.CharField(max_length=400)
    tipo = models.CharField(max_length=200)
    autor = models.CharField(max_length=300)
    ano = models.PositiveIntegerField()
    instituicao = models.CharField(max_length=300)
    resumo = models.TextField()
    link = models.CharField(max_length=500, blank=True, default="#")

    class Meta(OrderedModel.Meta):
        db_table = "portal_academicpaper"
        verbose_name = "trabalho acadêmico"
        verbose_name_plural = "trabalhos acadêmicos"

    def __str__(self) -> str:
        return self.titulo


class ThematicModule(OrderedModel):
    """Módulo de formação (eixo temático) da plataforma."""

    slug = models.SlugField(unique=True)
    titulo = models.CharField(max_length=200)
    icone = models.CharField(max_length=50, blank=True)
    resumo = models.TextField()
    topicos = models.JSONField(default=list, blank=True, help_text="Lista de tópicos do módulo")

    class Meta(OrderedModel.Meta):
        db_table = "portal_thematicmodule"
        verbose_name = "módulo temático"
        verbose_name_plural = "módulos temáticos"

    def __str__(self) -> str:
        return self.titulo


class ScreeningTechnology(OrderedModel):
    """Tecnologia avaliada no screening de novos usos do subsolo (CCUS, H2, gás...)."""

    slug = models.SlugField(unique=True)
    nome = models.CharField(max_length=200)
    descricao = models.TextField()
    tag = models.CharField(max_length=100)
    potencial_bacia = models.CharField(max_length=200)
    cor = models.CharField(max_length=100, help_text="Cor CSS usada no radar, ex.: var(--color-emerald)")
    criterios_base = models.JSONField(default=dict, help_text="Notas 0–100 por critério do screening")
    data_gaps = models.JSONField(default=list, blank=True)

    class Meta(OrderedModel.Meta):
        db_table = "portal_screeningtechnology"
        verbose_name = "tecnologia de screening"
        verbose_name_plural = "tecnologias de screening"

    def __str__(self) -> str:
        return self.nome


class RegulatoryMilestone(OrderedModel):
    """Etapa do rito regulatório da ANP (linha do tempo da plataforma)."""

    fase = models.CharField(max_length=200)
    titulo = models.CharField(max_length=300)
    prazo_medio = models.CharField(max_length=100)
    orgao = models.CharField(max_length=300)
    descricao = models.TextField()
    entregaveis = models.JSONField(default=list, blank=True)

    class Meta(OrderedModel.Meta):
        db_table = "portal_regulatorymilestone"
        verbose_name = "rito regulatório"
        verbose_name_plural = "ritos regulatórios"

    def __str__(self) -> str:
        return f"{self.fase} — {self.titulo}"


class CollaborationDemand(OrderedModel):
    """Demanda de colaboração publicada por operadores ou parceiros."""

    slug = models.SlugField(unique=True)
    titulo = models.CharField(max_length=300)
    autor = models.CharField(max_length=300)
    categoria = models.CharField(max_length=200)
    status = models.CharField(max_length=100)
    descricao = models.TextField()
    interessados = models.PositiveIntegerField(default=0, help_text="Quantos grupos manifestaram interesse")

    class Meta(OrderedModel.Meta):
        db_table = "portal_collaborationdemand"
        verbose_name = "demanda de colaboração"
        verbose_name_plural = "demandas de colaboração"

    def __str__(self) -> str:
        return self.titulo


class DemandResponse(OrderedModel):
    """Proposta recebida para uma demanda de colaboração."""

    demand = models.ForeignKey(CollaborationDemand, on_delete=models.CASCADE, related_name="respostas")
    de = models.CharField(max_length=200)
    proposta = models.TextField()

    class Meta(OrderedModel.Meta):
        db_table = "portal_demandresponse"
        verbose_name = "resposta à demanda"
        verbose_name_plural = "respostas às demandas"

    def __str__(self) -> str:
        return f"{self.de} → {self.demand}"


class LegalInstrument(models.Model):
    """Termo jurídico de uso e isenção de responsabilidade. O ativo mais recente aparece no site."""

    titulo = models.CharField(max_length=300)
    versao = models.CharField(max_length=100)
    ativo = models.BooleanField(default=True, help_text="O termo ativo mais recente é exibido no site")
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "portal_legalinstrument"
        ordering = ["-atualizado_em"]
        verbose_name = "termo jurídico"
        verbose_name_plural = "termos jurídicos"

    def __str__(self) -> str:
        return f"{self.titulo} ({self.versao})"


class LegalArticle(OrderedModel):
    """Artigo (cláusula) de um termo jurídico."""

    instrument = models.ForeignKey(LegalInstrument, on_delete=models.CASCADE, related_name="artigos")
    num = models.CharField(max_length=200, help_text="Numeração e título, ex.: Art. 1º - Do Objeto")
    texto = models.TextField()

    class Meta(OrderedModel.Meta):
        db_table = "portal_legalarticle"
        verbose_name = "artigo"
        verbose_name_plural = "artigos"

    def __str__(self) -> str:
        return self.num
