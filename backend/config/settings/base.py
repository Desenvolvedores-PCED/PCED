"""
Configurações comuns a todos os ambientes do back-end do Campo Escola Digital.

Organização das configurações (padrão "settings por ambiente"):

    base.py  -> tudo que vale para qualquer ambiente (este arquivo)
    dev.py   -> desenvolvimento local (DEBUG ligado, facilidades)
    test.py  -> testes automatizados (rápido e isolado)
    prod.py  -> produção (endurecido: HTTPS, cookies seguros, HSTS...)

O ambiente é escolhido pela variável DJANGO_SETTINGS_MODULE (o manage.py usa dev ou
test automaticamente; o wsgi/asgi usa prod). Valores sensíveis vêm do ambiente — veja
config/env.py e o .env.example.
"""

from config.env import BACKEND_DIR, env_bool, env_float, env_int, env_list, env_str

BASE_DIR = BACKEND_DIR

# ---------------------------------------------------------------------------
# Núcleo
# ---------------------------------------------------------------------------

# Cada ambiente define DEBUG e SECRET_KEY (prod exige uma chave forte).
DEBUG = False
SECRET_KEY = env_str("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")

INSTALLED_APPS = [
    # Django
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
    # Terceiros
    "corsheaders",  # libera a API para a origem do site (CORS)
    "axes",  # bloqueio de força bruta no login
    "django_otp",  # autenticação em dois fatores (2FA)
    "django_otp.plugins.otp_totp",  # códigos de app autenticador (TOTP)
    "django_otp.plugins.otp_static",  # códigos de recuperação
    # Domínios do projeto (monólito modular: um app por área de negócio)
    "apps.core",
    "apps.conteudo",
    "apps.cadastros",
    "apps.assistente",
    "apps.geoagent",
    "apps.forum",
    "apps.desafios",
    "apps.anp",
    # Histórico de migrações do app antigo (as tabelas vieram dele); sem código próprio
    "portal",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise: serve /static/ diretamente do processo (sem Nginx separado em producao)
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "apps.core.security.middleware.SecurityHeadersMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    # CSRF padrão + aceita a origem do próprio site quando ele repassa /api (proxy do Next)
    "apps.core.security.csrf.SiteProxyCsrfMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django_otp.middleware.OTPMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # O axes precisa ser o último: ele bloqueia requisições de quem foi travado
    "axes.middleware.AxesMiddleware",
]

# O CSRF é aplicado pelo SiteProxyCsrfMiddleware, que ESTENDE o CsrfViewMiddleware do
# Django. A checagem de deploy security.W003 só reconhece o caminho exato do middleware
# padrão, então o aviso é silenciado; a presença da proteção é garantida pela checagem
# própria core.W005 (apps/core/checks.py).
SILENCED_SYSTEM_CHECKS = ["security.W003"]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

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

# ---------------------------------------------------------------------------
# Banco de dados — PostgreSQL (com busca textual em português para a IA)
# ---------------------------------------------------------------------------

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env_str("POSTGRES_DB", "pced"),
        "USER": env_str("POSTGRES_USER", "pced"),
        "PASSWORD": env_str("POSTGRES_PASSWORD"),
        # 127.0.0.1 e não "localhost": no Windows, "localhost" tenta antes o IPv6 (::1), que o
        # Docker (publicado só em 127.0.0.1) aceita e deixa pendurado
        "HOST": env_str("POSTGRES_HOST", "127.0.0.1"),
        "PORT": env_str("POSTGRES_PORT", "5432"),
        # Reaproveita conexões por até 60 s (menos latência por requisição)
        "CONN_MAX_AGE": env_int("POSTGRES_CONN_MAX_AGE", 60),
        "CONN_HEALTH_CHECKS": True,
        # Falha em 10 s em vez de travar o servidor se o banco não responder
        "OPTIONS": {"connect_timeout": env_int("POSTGRES_CONNECT_TIMEOUT", 10)},
    }
}

# Cache: usado pelos limites de uso (rate limit). Em memória por padrão; em produção
# fica no banco, para valer entre vários processos do servidor (veja prod.py).
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

# ---------------------------------------------------------------------------
# Autenticação, senhas e proteção do login do admin
# ---------------------------------------------------------------------------

AUTHENTICATION_BACKENDS = [
    # O axes vem primeiro: recusa a tentativa se o usuário/IP estiver bloqueado
    "axes.backends.AxesStandaloneBackend",
    "django.contrib.auth.backends.ModelBackend",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Bloqueio de força bruta (django-axes): após N erros, a combinação usuário+IP fica
# travada por um período. Um login certo zera a contagem.
AXES_FAILURE_LIMIT = env_int("AXES_FAILURE_LIMIT", 5)
AXES_COOLOFF_TIME = env_float("AXES_COOLOFF_HOURS", 1)  # horas
AXES_LOCKOUT_PARAMETERS = [["username", "ip_address"]]
AXES_RESET_ON_SUCCESS = True
AXES_CLIENT_IP_CALLABLE = "apps.core.security.client.get_client_ip"
AXES_LOCKOUT_TEMPLATE = "core/login_bloqueado.html"  # explicação em português no lugar do texto padrão

# Endereço do painel administrativo. Trocar o padrão "admin/" dificulta ataques
# automatizados que procuram painéis em endereços conhecidos.
ADMIN_URL = env_str("ADMIN_URL", "admin/").strip("/") + "/"
# 2FA obrigatório no admin (código de app autenticador). Só pode ser desligado no
# desenvolvimento local; prod.py sempre liga.
ADMIN_REQUIRE_2FA = env_bool("ADMIN_REQUIRE_2FA", True)
OTP_TOTP_ISSUER = "Campo Escola Digital"

# Sessões do admin: expiram em 8 horas ou ao fechar o navegador
SESSION_COOKIE_AGE = env_int("SESSION_COOKIE_AGE_SECONDS", 8 * 60 * 60)
SESSION_EXPIRE_AT_BROWSER_CLOSE = True
SESSION_COOKIE_HTTPONLY = True  # JavaScript não lê o cookie de sessão
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = True
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")
# Erro de CSRF nas rotas /api/ responde em JSON (o site mostra a mensagem); no admin, a página padrão
CSRF_FAILURE_VIEW = "apps.core.http.csrf_failure"

# ---------------------------------------------------------------------------
# Cabeçalhos de segurança (valem em todos os ambientes)
# ---------------------------------------------------------------------------

X_FRAME_OPTIONS = "DENY"  # impede o site de ser embutido em iframes (clickjacking)
SECURE_CONTENT_TYPE_NOSNIFF = True  # navegador não "adivinha" o tipo dos arquivos
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"

# Content-Security-Policy aplicada pelo SecurityHeadersMiddleware.
# API: só devolve JSON, nada pode ser carregado. Admin: só recursos do próprio servidor.
CSP_API = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
CSP_HTML = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; "
    "frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
)
PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=()"

# Quantos proxies reversos confiáveis ficam na frente do Django (nginx, balanceador).
# 0 = acesso direto: o IP vem da conexão. Com proxy, o IP real vem do X-Forwarded-For,
# que só é confiável se vier do nosso proxy — por isso o número precisa ser exato.
TRUSTED_PROXY_COUNT = env_int("TRUSTED_PROXY_COUNT", 0)

# ---------------------------------------------------------------------------
# Limites de requisições e uploads
# ---------------------------------------------------------------------------

DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # corpo de formulários (texto colado no admin)
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
FILE_UPLOAD_PERMISSIONS = 0o640  # arquivos enviados não ficam executáveis nem públicos
DATA_UPLOAD_MAX_NUMBER_FIELDS = 2000

# Corpo máximo das requisições JSON da API pública
API_MAX_JSON_BYTES = env_int("API_MAX_JSON_BYTES", 64 * 1024)

# Limites de uso das rotas públicas de escrita: "quantidade/período" (s, m, h, d)
RATE_LIMITS = {
    "rv_access": env_str("RATE_LIMIT_RV_ACCESS", "5/h"),
    # Criação de contas: só conta cadastros concluídos (erros de digitação não gastam o limite)
    "account_register": env_str("RATE_LIMIT_ACCOUNT_REGISTER", "20/h"),
    # Edição do próprio perfil e troca de senha (por conta; a senha conta toda tentativa)
    "account_profile": env_str("RATE_LIMIT_ACCOUNT_PROFILE", "20/h"),
    "account_password": env_str("RATE_LIMIT_ACCOUNT_PASSWORD", "10/h"),
    # Fóruns: novos tópicos e respostas por conexão (todos passam pela moderação)
    "forum_post": env_str("RATE_LIMIT_FORUM_POST", "10/h"),
    # Fórum das empresas: novas publicações (moderadas) e participação/envio de resolução
    "desafio_post": env_str("RATE_LIMIT_DESAFIO_POST", "10/h"),
    "desafio_participacao": env_str("RATE_LIMIT_DESAFIO_PARTICIPACAO", "30/h"),
    "demand_interest": env_str("RATE_LIMIT_DEMAND_INTEREST", "20/h"),
    # 1 manifestação por pessoa por demanda por dia (evita inflar o contador)
    "demand_interest_same": "1/d",
    # Agente Geológico: cada análise simula milhares de cenários (~0,2 s de CPU); o painel
    # recalcula enquanto o visitante digita, com espera entre as teclas
    "geoagent_analysis": env_str("RATE_LIMIT_GEOAGENT_ANALYSIS", "60/m"),
    "geoagent_validation": env_str("RATE_LIMIT_GEOAGENT_VALIDATION", "20/h"),
    # Mapa: cada clique consulta o servidor da ANP (até uma consulta por camada ligada)
    "anp_info": env_str("RATE_LIMIT_ANP_INFO", "60/m"),
    # Busca e filtros do painel do mapa e detalhe de um item (WFS da ANP, com cache)
    "anp_busca": env_str("RATE_LIMIT_ANP_BUSCA", "60/m"),
    "anp_filtros": env_str("RATE_LIMIT_ANP_FILTROS", "60/m"),
    "anp_item": env_str("RATE_LIMIT_ANP_ITEM", "120/m"),
}

# Documentos da base de conhecimento (upload no admin)
DOCUMENT_MAX_MB = env_int("DOCUMENT_MAX_MB", 15)
DOCUMENT_MAX_PAGES = env_int("DOCUMENT_MAX_PAGES", 400)
DOCUMENT_MAX_CHARS = env_int("DOCUMENT_MAX_CHARS", 2_000_000)

# ---------------------------------------------------------------------------
# Internacionalização, arquivos estáticos e mídia
# ---------------------------------------------------------------------------

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Bahia"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

# ---------------------------------------------------------------------------
# Integração com o front-end
# ---------------------------------------------------------------------------

# CORS: só necessário quando o navegador chama a API em outra origem. O site Next.js
# repassa /api ao Django (rewrites), então o navegador fala só com a origem do site e o
# CORS normalmente fica vazio. Nunca use "liberar tudo".
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")
CORS_URLS_REGEX = r"^/api/.*$"
CORS_ALLOW_CREDENTIALS = False

# Endereço do site; a raiz do Django redireciona para ele
FRONTEND_URL = env_str("FRONTEND_URL", "http://localhost:3000")
# O site (Next) repassa /api ao Django: os envios das contas chegam com a origem do site,
# que precisa ser confiável para o CSRF aceitar o login e o cadastro.
if FRONTEND_URL and FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS = [*CSRF_TRUSTED_ORIGINS, FRONTEND_URL]

# ---------------------------------------------------------------------------
# Assistente de IA (RAG com Claude)
# ---------------------------------------------------------------------------
# A chave fica só no servidor (ANTHROPIC_API_KEY, lida pelo SDK da Anthropic). Sem ela,
# o assistente funciona em "modo de demonstração", mostrando os trechos da base.

ASSISTANT = {
    "MODEL": env_str("ASSISTANT_MODEL", "claude-opus-5-5"),
    # Esforço de raciocínio: low | medium | high | xhigh | max ("low" é bom para chat)
    "EFFORT": env_str("ASSISTANT_EFFORT", "low"),
    "MAX_TOKENS": env_int("ASSISTANT_MAX_TOKENS", 2048),
    "TOP_K": env_int("ASSISTANT_TOP_K", 6),  # trechos enviados por pergunta
    "MAX_QUESTION_CHARS": env_int("ASSISTANT_MAX_QUESTION_CHARS", 800),
    "MAX_HISTORY_TURNS": env_int("ASSISTANT_MAX_HISTORY_TURNS", 6),
    # Limites por usuário (identificado pelo hash do IP)
    "RATE_PER_MINUTE": env_int("ASSISTANT_RATE_PER_MINUTE", 6),
    "RATE_PER_DAY": env_int("ASSISTANT_RATE_PER_DAY", 40),
    # Teto de gasto da aplicação, em US$ (0 = sem teto). Ao atingir, entra o modo degradado.
    "DAILY_BUDGET_USD": env_float("ASSISTANT_DAILY_BUDGET_USD", 2),
    "MONTHLY_BUDGET_USD": env_float("ASSISTANT_MONTHLY_BUDGET_USD", 30),
    "CACHE_DAYS": env_int("ASSISTANT_CACHE_DAYS", 7),  # respostas reaproveitadas
    # CAPTCHA Cloudflare Turnstile (opcional; recomendado em produção)
    "TURNSTILE_SITE_KEY": env_str("TURNSTILE_SITE_KEY"),
    "TURNSTILE_SECRET_KEY": env_str("TURNSTILE_SECRET_KEY"),
}

# ---------------------------------------------------------------------------
# Logs: eventos de segurança vão para o logger "security" (sem dados pessoais)
# ---------------------------------------------------------------------------

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "simple": {"format": "{asctime} {levelname} [{name}] {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "simple"},
    },
    "root": {"handlers": ["console"], "level": "WARNING"},
    "loggers": {
        "security": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "axes": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "apps": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

# ---------------------------------------------------------------------------
# Camadas da ANP no mapa (apps/anp)
# ---------------------------------------------------------------------------

# GeoServer público do GeoMaps da ANP, consultado ao clicar no mapa (GetFeatureInfo)
ANP_WMS_URL = env_str("ANP_WMS_URL", "https://geomaps.anp.gov.br/geoserver/wms")
# Mesmo GeoServer, via WFS: busca, filtros e detalhe dos itens do painel do mapa
ANP_WFS_URL = env_str("ANP_WFS_URL", "https://geomaps.anp.gov.br/geoserver/wfs")
ANP_TIMEOUT_SECONDS = env_float("ANP_TIMEOUT_SECONDS", 10)
# Bacia padrão do painel do mapa (o visitante pode trocar no filtro "Bacia")
ANP_BACIA = env_str("ANP_BACIA", "Recôncavo")
