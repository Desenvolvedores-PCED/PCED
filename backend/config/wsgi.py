"""
Ponto de entrada WSGI (servidores como Gunicorn ou uWSGI em produção).

Usa as configurações de produção, a menos que DJANGO_SETTINGS_MODULE diga outra coisa.
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")

application = get_wsgi_application()
