"""Configuração do app das camadas da ANP."""

from django.apps import AppConfig


class AnpConfig(AppConfig):
    """Consulta às camadas do GeoMaps da ANP (sem tabelas no banco)."""

    name = "apps.anp"
    label = "anp"
    verbose_name = "Camadas da ANP"
