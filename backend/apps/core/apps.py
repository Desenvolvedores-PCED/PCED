"""Configuração do app core: liga o 2FA no admin e registra as checagens de segurança."""

from django.apps import AppConfig
from django.conf import settings


class CoreConfig(AppConfig):
    """Inicialização do app core."""

    name = "apps.core"
    label = "core"
    verbose_name = "Núcleo e segurança"

    def ready(self) -> None:
        """
        Executado uma vez quando o Django termina de carregar os apps.

        1. Registra as checagens de configuração (avisos em `manage.py check --deploy`).
        2. Usa o painel inicial do admin com o atalho para os indicadores.
        3. Se o 2FA for obrigatório, troca a classe do site do admin pela do django-otp:
           o login passa a pedir o código do app autenticador e só usuários com
           dispositivo confirmado entram. Trocar a classe da instância existente
           (em vez de criar outro site) mantém todos os modelos já registrados.
        """
        from django.contrib import admin

        from . import checks  # noqa: F401 - o import registra as checagens

        # Painel inicial do admin com o atalho para os indicadores (Etapa 9)
        admin.site.index_template = "core/admin_index.html"

        if settings.ADMIN_REQUIRE_2FA:
            from django_otp.admin import OTPAdminSite

            from .security.otp import OTPLoginForm

            admin.site.__class__ = OTPAdminSite
            admin.site.login_form = OTPLoginForm  # código no mesmo envio da senha, mensagens em português
