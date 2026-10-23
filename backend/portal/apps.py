"""Configuração do app histórico "portal" (só migrações; ver portal/__init__.py)."""

from django.apps import AppConfig


class PortalConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "portal"
    verbose_name = "Portal (histórico de migrações)"
