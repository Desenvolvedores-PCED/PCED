"""
Configurações dos testes automatizados (python manage.py test).

Isoladas do .env do desenvolvedor no que importa: cache em memória, hash de senha
rápido, 2FA ligado (para testar a proteção) e nenhuma chamada real à API da IA
(os testes injetam um cliente falso).
"""

from .base import *  # noqa: F403

DEBUG = False
SECRET_KEY = "test-secret-key-only-for-automated-tests-0123456789abcdef"  # noqa: S105

CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

# Hash de senha rápido: os testes criam usuários e não precisam de segurança real aqui
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

ADMIN_REQUIRE_2FA = True
ADMIN_URL = "admin/"
TRUSTED_PROXY_COUNT = 0

# Assistente com valores fixos, independentes do .env de quem roda os testes
ASSISTANT = {
    **ASSISTANT,  # noqa: F405
    "MODEL": "claude-opus-5-5",
    "EFFORT": "low",
    "RATE_PER_MINUTE": 6,
    "RATE_PER_DAY": 40,
    "DAILY_BUDGET_USD": 2,
    "MONTHLY_BUDGET_USD": 30,
    "CACHE_DAYS": 7,
    "TURNSTILE_SITE_KEY": "",
    "TURNSTILE_SECRET_KEY": "",
}
RATE_LIMITS = {
    "rv_access": "5/h",
    "account_register": "20/h",
    "account_profile": "1000/h",
    "account_password": "1000/h",
    "forum_post": "10/h",
    "desafio_post": "10/h",
    "desafio_participacao": "30/h",
    "demand_interest": "20/h",
    "demand_interest_same": "1/d",
    "geoagent_analysis": "1000/m",
    "geoagent_validation": "1000/h",
    "anp_info": "1000/m",
    "anp_busca": "1000/m",
    "anp_filtros": "1000/m",
    "anp_item": "1000/m",
}
MEDIA_ROOT = BASE_DIR / "media" / "_testes"  # noqa: F405
