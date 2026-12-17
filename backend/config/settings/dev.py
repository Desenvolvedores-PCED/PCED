"""
Configurações de desenvolvimento local.

DEBUG ligado (páginas de erro detalhadas) e chave secreta de desenvolvimento quando
nenhuma for definida. NUNCA use este arquivo em um servidor acessível pela internet.
"""

from config.env import env_bool

from .base import *  # noqa: F403 - herda tudo do base e só ajusta o necessário
from .base import SECRET_KEY

DEBUG = True

# Chave só para o computador do desenvolvedor; produção exige DJANGO_SECRET_KEY
SECRET_KEY = SECRET_KEY or "dev-only-insecure-key-nao-use-em-producao"  # noqa: S105

# Em desenvolvimento dá para entrar no admin sem o código do celular, se preferir.
ADMIN_REQUIRE_2FA = env_bool("ADMIN_REQUIRE_2FA", True)

# No computador do desenvolvedor, testar cadastros repetidos não deve esbarrar no limite
# anti-spam (todos os pedidos chegam do mesmo endereço, 127.0.0.1). "0/h" = sem limite.
RATE_LIMITS = {
    **RATE_LIMITS,  # noqa: F405
    "rv_access": "0/h",
    "account_register": "0/h",
    "account_profile": "0/h",
    "account_password": "0/h",
    "forum_post": "0/h",
    "desafio_post": "0/h",
}
