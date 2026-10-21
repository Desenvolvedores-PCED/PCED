"""
Configurações do back-end Django da Plataforma PCED.

Os valores sensíveis e de ambiente vêm de variáveis de ambiente, carregadas
do arquivo `.env` na raiz do repositório (veja `.env.example`).
"""

import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR.parent / ".env")


def env_bool(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


def env_list(name, default=""):
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG", False)

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError("Defina DJANGO_SECRET_KEY (ou DJANGO_DEBUG=true em desenvolvimento).")
    SECRET_KEY = "dev-only-insecure-key"

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")


# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    "corsheaders",
    "portal",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# Database — PostgreSQL

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB", "pced"),
        "USER": os.environ.get("POSTGRES_USER", "pced"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
        "HOST": os.environ.get("POSTGRES_HOST", "localhost"),
        "PORT": os.environ.get("POSTGRES_PORT", "5432"),
    }
}


# Password validation

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# Internationalization

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Bahia"
USE_I18N = True
USE_TZ = True


# Static files (admin)

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# Arquivos enviados pelo admin (documentos da base de conhecimento)
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# CORS — só é necessário quando o front-end é servido em outra origem
# (em desenvolvimento o Vite faz proxy de /api, então a origem é a mesma).

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:5173")
CORS_URLS_REGEX = r"^/api/.*$"


# Endereço do site (front-end). A raiz do Django redireciona para ele.

FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")


# Assistente de IA (RAG com Claude)
# A chave fica só no servidor: ANTHROPIC_API_KEY no .env (lida pelo SDK da Anthropic).
# Sem chave, o assistente responde em "modo degradado", mostrando os trechos da base.

def env_int(name, default):
    return int(os.environ.get(name, default))


def env_float(name, default):
    return float(os.environ.get(name, default))


ASSISTANT = {
    "MODEL": os.environ.get("ASSISTANT_MODEL", "claude-opus-5-5"),
    # Esforço de raciocínio: low | medium | high | xhigh | max ("low" é bom para chat)
    "EFFORT": os.environ.get("ASSISTANT_EFFORT", "low"),
    "MAX_TOKENS": env_int("ASSISTANT_MAX_TOKENS", 2048),
    # Trechos da base enviados junto com cada pergunta
    "TOP_K": env_int("ASSISTANT_TOP_K", 6),
    "MAX_QUESTION_CHARS": env_int("ASSISTANT_MAX_QUESTION_CHARS", 800),
    "MAX_HISTORY_TURNS": env_int("ASSISTANT_MAX_HISTORY_TURNS", 6),
    # Limites por usuário (identificado pelo hash do IP)
    "RATE_PER_MINUTE": env_int("ASSISTANT_RATE_PER_MINUTE", 6),
    "RATE_PER_DAY": env_int("ASSISTANT_RATE_PER_DAY", 40),
    # Teto de gasto da aplicação, em dólares (0 = sem teto). Ao atingir, entra o modo degradado.
    "DAILY_BUDGET_USD": env_float("ASSISTANT_DAILY_BUDGET_USD", 2),
    "MONTHLY_BUDGET_USD": env_float("ASSISTANT_MONTHLY_BUDGET_USD", 30),
    # Respostas reaproveitadas para perguntas repetidas (dias; 0 desliga)
    "CACHE_DAYS": env_int("ASSISTANT_CACHE_DAYS", 7),
    # CAPTCHA Cloudflare Turnstile (opcional; recomendado em produção)
    "TURNSTILE_SITE_KEY": os.environ.get("TURNSTILE_SITE_KEY", ""),
    "TURNSTILE_SECRET_KEY": os.environ.get("TURNSTILE_SECRET_KEY", ""),
}
