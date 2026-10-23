"""Configuração do app do assistente: liga a reindexação automática da base."""

from django.apps import AppConfig


class AssistenteConfig(AppConfig):
    """Assistente de IA (RAG)."""

    name = "apps.assistente"
    label = "assistente"
    verbose_name = "Assistente de IA"

    def ready(self) -> None:
        # Ouvir os sinais aqui (e não no app de conteúdo) mantém a dependência numa só
        # direção: o assistente conhece o conteúdo; o conteúdo não sabe que a IA existe.
        from .signals import connect_signals

        connect_signals()
