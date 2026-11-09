"""
Limpeza de textos livres enviados pelas contas do site (fóruns, desafios).

Recusa caracteres de controle e textos que planilhas interpretariam como fórmula (injeção
de CSV/Excel), normaliza espaços e quebras de linha e aplica limites de tamanho.
"""

import re

from .http import ApiError

_CONTROL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_FORMULA_PREFIXES = ("=", "+", "-", "@")


def clean_text(value, label: str, *, min_len: int, max_len: int, single_line: bool = False) -> str:
    """
    Normaliza um texto livre e recusa conteúdo perigoso.

    Raises:
        ApiError: caracteres inválidos, tamanho fora dos limites ou início de fórmula.
    """
    text = str(value or "")
    if _CONTROL.search(text):
        raise ApiError(f"{label} contém caracteres inválidos.")
    text = (
        " ".join(text.split())
        if single_line
        else "\n".join(line.rstrip() for line in text.strip().splitlines())
    )
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) < min_len:
        raise ApiError(f"{label} precisa ter pelo menos {min_len} caracteres.")
    if len(text) > max_len:
        raise ApiError(f"{label} pode ter no máximo {max_len} caracteres.")
    if text.startswith(_FORMULA_PREFIXES):
        raise ApiError(f"{label} não pode começar com {text[0]}.")
    return text
