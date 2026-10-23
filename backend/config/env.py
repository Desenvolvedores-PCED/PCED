"""
Leitura de variáveis de ambiente para as configurações do Django.

Todas as configurações sensíveis (chaves, senhas, domínios) vêm do ambiente — nunca
do código — seguindo a prática dos "12 fatores". Em desenvolvimento elas são lidas
do arquivo `.env` na raiz do repositório (veja `.env.example`).

As funções convertem o texto da variável para o tipo certo e falham cedo, com uma
mensagem clara, quando um valor é inválido: é melhor o servidor não subir do que subir
com uma configuração errada.
"""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

#: Pasta backend/ (onde fica o manage.py)
BACKEND_DIR = Path(__file__).resolve().parent.parent
#: Raiz do repositório (onde ficam o .env e o docker-compose.yml)
REPO_DIR = BACKEND_DIR.parent

# Variáveis já definidas no sistema têm prioridade sobre o .env (override=False)
load_dotenv(REPO_DIR / ".env", override=False)

_TRUE = {"1", "true", "yes", "on", "sim"}
_FALSE = {"0", "false", "no", "off", "nao", "não", ""}


def env_str(name: str, default: str = "") -> str:
    """Texto da variável, sem espaços nas pontas. Variável vazia (ex.: `ADMIN_URL=`) usa o padrão."""
    return os.environ.get(name, "").strip() or default


def env_required(name: str) -> str:
    """Texto obrigatório: interrompe a inicialização se a variável estiver vazia."""
    value = env_str(name)
    if not value:
        raise ImproperlyConfigured(f"A variável de ambiente {name} é obrigatória neste ambiente.")
    return value


def env_bool(name: str, default: bool = False) -> bool:
    """Booleano aceitando true/false, 1/0, yes/no, on/off e sim/não."""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    value = raw.strip().lower()
    if value in _TRUE:
        return True
    if value in _FALSE:
        return False
    raise ImproperlyConfigured(f"{name} deve ser verdadeiro ou falso, recebido: {raw!r}")


def env_int(name: str, default: int) -> int:
    """Número inteiro."""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise ImproperlyConfigured(f"{name} deve ser um número inteiro, recebido: {raw!r}") from exc


def env_float(name: str, default: float) -> float:
    """Número decimal (use ponto: 2.5)."""
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return float(raw)
    except ValueError as exc:
        raise ImproperlyConfigured(f"{name} deve ser um número, recebido: {raw!r}") from exc


def env_list(name: str, default: str = "") -> list[str]:
    """Lista separada por vírgulas ("a.com, b.com" -> ["a.com", "b.com"])."""
    return [item.strip() for item in env_str(name, default).split(",") if item.strip()]
