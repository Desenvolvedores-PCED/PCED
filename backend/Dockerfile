# Imagem de produção do Django (Gunicorn). Usada pelo docker-compose.prod.yml.
#
#   docker build -t pced-backend backend/
#
# As configurações vêm do ambiente (config.settings.prod); nada sensível entra na imagem.

FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Dependências primeiro: a camada fica em cache enquanto o requirements.txt não mudar
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

# Arquivos estáticos (admin) gerados na imagem e servidos pelo WhiteNoise.
# As variáveis abaixo só existem para as configurações de produção carregarem no build.
# FILE_UPLOAD_PERMISSIONS (0o640) também vale para o collectstatic; os estáticos são
# públicos e precisam ser legíveis pelo usuário sem root que roda o Gunicorn (chmod).
RUN DJANGO_SETTINGS_MODULE=config.settings.prod \
    DJANGO_SECRET_KEY=somente-para-o-build \
    DJANGO_ALLOWED_HOSTS=localhost \
    POSTGRES_PASSWORD=somente-para-o-build \
    python manage.py collectstatic --noinput \
    && chmod -R a+rX /app/staticfiles

# Roda sem root. A pasta media/ vira um volume (documentos enviados pelo admin).
RUN useradd --system --uid 1000 --home-dir /app app \
    && mkdir -p /app/media \
    && chown -R app:app /app/media
USER app

ENV DJANGO_SETTINGS_MODULE=config.settings.prod
EXPOSE 8000

# Threads ajudam nas respostas do assistente (esperam a API da Anthropic sem prender o worker)
CMD ["gunicorn", "config.wsgi:application", \
     "--bind", "0.0.0.0:8000", \
     "--workers", "2", "--threads", "4", \
     "--timeout", "120", \
     "--access-logfile", "-"]
