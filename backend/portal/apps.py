from django.apps import AppConfig


class PortalConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "portal"
    verbose_name = "Conteúdo do Portal PCED"

    def ready(self):
        from .signals import connect_signals

        connect_signals()
