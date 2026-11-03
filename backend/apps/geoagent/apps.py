"""Configuração do app do Agente Geológico."""

from django.apps import AppConfig


class GeoagentConfig(AppConfig):
    """Agente Geológico de screening (machine learning, sem tabelas no banco)."""

    name = "apps.geoagent"
    label = "geoagent"
    verbose_name = "Agente Geológico"
