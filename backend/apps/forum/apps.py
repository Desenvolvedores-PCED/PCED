"""Configuração do app de fóruns."""

from django.apps import AppConfig


class ForumConfig(AppConfig):
    """Fóruns de discussão com mediação (Etapa 8 do documento orientador)."""

    name = "apps.forum"
    label = "forum"
    verbose_name = "Fóruns e colaboração"
