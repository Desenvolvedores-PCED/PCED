"""Configuração do app de cadastros."""

from django.apps import AppConfig


class CadastrosConfig(AppConfig):
    """Dados enviados pelos visitantes do site."""

    name = "apps.cadastros"
    label = "cadastros"
    verbose_name = "Cadastros dos visitantes"
