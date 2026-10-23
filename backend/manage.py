#!/usr/bin/env python
"""
Utilitário de linha de comando do Django (migrate, runserver, test, comandos do projeto).

Escolha automática das configurações quando DJANGO_SETTINGS_MODULE não está definida:
- `python manage.py test ...`  -> config.settings.test
- qualquer outro comando        -> config.settings.dev (desenvolvimento local)

Em produção, defina DJANGO_SETTINGS_MODULE=config.settings.prod.
"""

import os
import sys


def main() -> None:
    """Executa o comando pedido na linha de comando."""
    default = "config.settings.test" if len(sys.argv) > 1 and sys.argv[1] == "test" else "config.settings.dev"
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", default)
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Não foi possível importar o Django. O ambiente virtual (.venv) está ativado?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
