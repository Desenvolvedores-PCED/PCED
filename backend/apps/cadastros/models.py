"""
Modelos dos dados enviados pelos visitantes.

Contêm dados pessoais (nome e e-mail): só a equipe com acesso ao admin os vê, e o site
nunca os devolve em listagens públicas (LGPD). A tabela mantém o nome original do app
"portal" para a reorganização do código não precisar mover dados.
"""

from django.conf import settings
from django.db import models


class RVAccessRegistration(models.Model):
    """Cadastro feito pelo formulário de acesso aos ambientes em realidade virtual."""

    class Perfil(models.TextChoices):
        ESTUDANTE = "Estudante/Docente", "Estudante ou Docente"
        OPERADOR = "Operador Independente", "Operador Independente (Indústria)"
        PESQUISADOR = "Pesquisador P&D", "Pesquisador de Centro de P&D"
        FORNECEDOR = "Fornecedor", "Fornecedor de Bens e Serviços"
        REGULADOR = "Regulador", "Órgão Público / Regulador (ANP)"

    class TipoConta(models.TextChoices):
        INDIVIDUAL = "individual", "Pessoa física"
        INSTITUCIONAL = "institucional", "Empresa ou instituição"

    class Categoria(models.TextChoices):
        ESTUDANTE = "estudante", "Estudante"
        DOCENTE = "docente", "Docente"
        PESQUISADOR = "pesquisador", "Pesquisador(a)"
        PROFISSIONAL = "profissional", "Profissional da indústria"
        EMPRESA = "empresa", "Representante de empresa"
        ORGAO_PUBLICO = "orgao_publico", "Representante de órgão ou instituição pública"
        OUTRO = "outro", "Outro"

    class NivelFormacao(models.TextChoices):
        TECNICO = "tecnico", "Técnico"
        GRADUACAO = "graduacao", "Graduação"
        ESPECIALIZACAO = "especializacao", "Especialização"
        MESTRADO = "mestrado", "Mestrado"
        DOUTORADO = "doutorado", "Doutorado"

    # Categorias que representam uma organização (cadastro institucional)
    CATEGORIAS_INSTITUCIONAIS = (Categoria.EMPRESA, Categoria.ORGAO_PUBLICO)

    class Origem(models.TextChoices):
        PLATAFORMA = "pced", "Página da plataforma"
        SIMULADOR = "rv", "Página do simulador"
        INICIAL = "index", "Página inicial"

    nome = models.CharField(max_length=200)
    email = models.EmailField()
    instituicao = models.CharField(max_length=200)
    perfil = models.CharField(max_length=50, choices=Perfil.choices, default=Perfil.ESTUDANTE)
    origem = models.CharField(
        max_length=50, blank=True, choices=Origem.choices, help_text="Página onde o cadastro foi feito"
    )
    # Cadastro unificado (Etapa 6). Campos opcionais para manter os registros antigos válidos.
    tipo_conta = models.CharField(
        max_length=20,
        choices=TipoConta.choices,
        default=TipoConta.INDIVIDUAL,
        help_text="Conta individual ou de representante de organização (sempre ligada a uma pessoa)",
    )
    categoria = models.CharField(max_length=30, blank=True, choices=Categoria.choices)
    cargo = models.CharField("cargo ou função", max_length=150, blank=True)
    area_atuacao = models.CharField("área de atuação", max_length=150, blank=True)
    curso = models.CharField("curso ou formação", max_length=150, blank=True)
    nivel_formacao = models.CharField(max_length=20, blank=True, choices=NivelFormacao.choices)
    pais = models.CharField("país", max_length=80, blank=True)
    estado = models.CharField(max_length=80, blank=True)
    termo_versao = models.CharField(
        "versão do termo aceito",
        max_length=100,
        blank=True,
        help_text="Versão do termo de uso ativo no momento do aceite (registrada pelo servidor)",
    )
    termo_aceito_em = models.DateTimeField("aceite do termo em", null=True, blank=True)
    # Conta com senha (login na plataforma). Vazio nos cadastros antigos, feitos sem senha.
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="cadastro_plataforma",
    )
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "portal_rvaccessregistration"
        ordering = ["-criado_em"]
        verbose_name = "cadastro de acesso RV"
        verbose_name_plural = "cadastros de acesso RV"

    def __str__(self) -> str:
        return f"{self.nome} <{self.email}>"


class LearningProgress(models.Model):
    """
    Progresso de aprendizagem de uma conta (Área do aluno): módulos estudados, dias de acesso,
    atividades práticas e perfil complementar. Guardado como JSON validado pelo serviço.
    """

    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="progresso_aprendizagem"
    )
    dados = models.JSONField(default=dict)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "progresso de aprendizagem"
        verbose_name_plural = "progressos de aprendizagem"

    def __str__(self) -> str:
        return f"Progresso de {self.usuario}"
