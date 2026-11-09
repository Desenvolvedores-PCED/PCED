"""Configuração do app de desafios."""

from django.apps import AppConfig


class DesafiosConfig(AppConfig):
    """Fórum das empresas: publicações e desafios lançados por empresas e instituições."""

    name = "apps.desafios"
    label = "desafios"
    verbose_name = "Desafios e publicações das empresas"
