#!/usr/bin/env bash
# Build do back-end no Render. No painel, o Build Command é só: bash build.sh
# (assim a configuração do serviço fica numa linha e não se perde ao reconectar o repositório)
set -o errexit

pip install -r requirements.txt
pip install gunicorn whitenoise
python manage.py collectstatic --noinput
python manage.py migrate --noinput
python manage.py configurar_perfis
# Primeiro administrador (com 2FA) a partir das variáveis PCED_ADMIN_*; só age uma vez
python manage.py criar_admin_inicial
# Conteúdo inicial do site: só carrega se o banco estiver vazio (nunca sobrescreve o admin)
python manage.py seed_pced
python manage.py createcachetable || true
