"""Configuração do app de conteúdo."""

from django.apps import AppConfig


class ConteudoConfig(AppConfig):
    """Conteúdo editorial do site, mantido pela equipe no admin."""

    name = "apps.conteudo"
    label = "conteudo"
    verbose_name = "Conteúdo do site"
