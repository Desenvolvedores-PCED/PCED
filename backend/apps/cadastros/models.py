"""
Modelos dos dados enviados pelos visitantes.

Contêm dados pessoais (nome e e-mail): só a equipe com acesso ao admin os vê, e o site
nunca os devolve em listagens públicas (LGPD). A tabela mantém o nome original do app
"portal" para a reorganização do código não precisar mover dados.
"""

from django.db import models


class RVAccessRegistration(models.Model):
    """Cadastro feito pelo formulário de acesso aos ambientes em realidade virtual."""

    class Perfil(models.TextChoices):
        ESTUDANTE = "Estudante/Docente", "Estudante ou Docente"
        OPERADOR = "Operador Independente", "Operador Independente (Indústria)"
        PESQUISADOR = "Pesquisador P&D", "Pesquisador de Centro de P&D"
        FORNECEDOR = "Fornecedor", "Fornecedor de Bens e Serviços"
        REGULADOR = "Regulador", "Órgão Público / Regulador (ANP)"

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
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "portal_rvaccessregistration"
        ordering = ["-criado_em"]
        verbose_name = "cadastro de acesso RV"
        verbose_name_plural = "cadastros de acesso RV"

    def __str__(self) -> str:
        return f"{self.nome} <{self.email}>"
