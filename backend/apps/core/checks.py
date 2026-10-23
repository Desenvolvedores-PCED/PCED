"""
Checagens de configuração de segurança do projeto.

Somam-se às do próprio Django em `python manage.py check --deploy`. Elas não impedem o
servidor de subir; avisam quando algo arriscado está configurado em produção.
"""

from django.conf import settings
from django.core.checks import Tags, Warning, register


@register(Tags.security, deploy=True)
def project_security_checks(app_configs, **kwargs) -> list[Warning]:
    """Avisos específicos do Campo Escola Digital para o ambiente de produção."""
    warnings: list[Warning] = []

    if settings.ADMIN_URL == "admin/":
        warnings.append(
            Warning(
                "O painel administrativo está no endereço padrão /admin/.",
                hint="Defina ADMIN_URL com um caminho difícil de adivinhar (ex.: gestao-ced-7x2/).",
                id="core.W001",
            )
        )

    if not settings.ADMIN_REQUIRE_2FA:
        warnings.append(
            Warning(
                "O login do admin está sem autenticação em dois fatores.",
                hint="Mantenha ADMIN_REQUIRE_2FA ligado em produção.",
                id="core.W002",
            )
        )

    if not settings.ASSISTANT["TURNSTILE_SECRET_KEY"]:
        warnings.append(
            Warning(
                "O assistente de IA está sem CAPTCHA (Turnstile).",
                hint="Robôs podem consumir seus créditos de IA. Configure TURNSTILE_SITE_KEY e "
                "TURNSTILE_SECRET_KEY.",
                id="core.W003",
            )
        )

    if any(origin.strip() == "*" for origin in settings.CORS_ALLOWED_ORIGINS):
        warnings.append(
            Warning(
                "CORS liberado para qualquer origem.",
                hint="Liste apenas o domínio do site em CORS_ALLOWED_ORIGINS.",
                id="core.W004",
            )
        )

    return warnings
