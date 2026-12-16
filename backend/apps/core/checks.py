"""
Checagens de configuração de segurança do projeto.

Somam-se às do próprio Django em `python manage.py check --deploy`. Elas não impedem o
servidor de subir; avisam quando algo arriscado está configurado em produção.
"""

from django.conf import settings
from django.core.checks import Tags, Warning, register

# Middlewares que aplicam a proteção CSRF (o do projeto estende o do Django).
CSRF_MIDDLEWARES = (
    "apps.core.security.csrf.SiteProxyCsrfMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
)


@register(Tags.security)
def csrf_middleware_check(app_configs, **kwargs) -> list[Warning]:
    """Garante um middleware de CSRF ativo (o aviso security.W003 do Django é silenciado)."""
    if any(middleware in settings.MIDDLEWARE for middleware in CSRF_MIDDLEWARES):
        return []
    return [
        Warning(
            "Nenhum middleware de proteção CSRF está ativo.",
            hint="Inclua SiteProxyCsrfMiddleware (ou CsrfViewMiddleware) em MIDDLEWARE.",
            id="core.W005",
        )
    ]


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
