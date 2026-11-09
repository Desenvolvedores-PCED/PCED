"""
Configurações de produção (servidor público).

Tudo aqui parte do princípio de que o site roda atrás de HTTPS. Valide com:

    DJANGO_SETTINGS_MODULE=config.settings.prod python manage.py check --deploy

Variáveis obrigatórias: DJANGO_SECRET_KEY, DJANGO_ALLOWED_HOSTS, POSTGRES_PASSWORD.
"""

from config.env import env_bool, env_int, env_list, env_required, env_str

from .base import *  # noqa: F403

DEBUG = False

# Chave secreta forte e obrigatória (assina sessões e tokens)
SECRET_KEY = env_required("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
if not ALLOWED_HOSTS:
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("Defina DJANGO_ALLOWED_HOSTS com o(s) domínio(s) do servidor.")

DATABASES["default"]["PASSWORD"] = env_required("POSTGRES_PASSWORD")  # noqa: F405

# 2FA sempre obrigatório no admin em produção (não há como desligar pelo .env)
ADMIN_REQUIRE_2FA = True

# HTTPS em tudo -----------------------------------------------------------------
SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
# Atrás de um proxy que termina o HTTPS (nginx, Caddy, balanceador), ele informa o protocolo
# original neste cabeçalho. Só ligue se o proxy SEMPRE sobrescrever o cabeçalho.
if env_bool("SECURE_BEHIND_PROXY", False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# HSTS: o navegador passa a recusar HTTP para este domínio por 1 ano
SECURE_HSTS_SECONDS = env_int("SECURE_HSTS_SECONDS", 31_536_000)
SECURE_HSTS_INCLUDE_SUBDOMAINS = env_bool("SECURE_HSTS_INCLUDE_SUBDOMAINS", True)
SECURE_HSTS_PRELOAD = env_bool("SECURE_HSTS_PRELOAD", True)

# Cookies só trafegam por HTTPS
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

# Cache no banco: os limites de uso valem para todos os processos do servidor.
# Crie a tabela uma vez com: python manage.py createcachetable
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache",
        "LOCATION": "cache_limites",
    }
}

# WhiteNoise: compressão e cache de longa duração para arquivos estáticos
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}
