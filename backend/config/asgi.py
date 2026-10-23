"""
Ponto de entrada ASGI (servidores como Uvicorn ou Daphne em produção).

Usa as configurações de produção, a menos que DJANGO_SETTINGS_MODULE diga outra coisa.
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")

application = get_asgi_application()
