"""
Dados de treino do agente: intervalos de reservatório da Bacia do Recôncavo extraídos da
planilha aplicacao_ut.xlsx (scripts/extrair_geologia_planilha.py).

Cada intervalo é um dicionário com id, linha, campo, poço, intervalo, `entradas` (as 13
entradas geológicas, que podem faltar) e, nos intervalos com dados completos, `planilha`: as
notas que a própria planilha calculou para cada tecnologia (o gabarito dos testes).
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent / "dados" / "intervalos-reconcavo.json"


@cache
def load_dataset() -> dict:
    """Conteúdo do arquivo de dados (lido uma vez por processo)."""
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def intervals() -> list[dict]:
    """Todos os intervalos (dados completos ou parciais)."""
    return load_dataset()["intervalos"]


def complete_intervals(items: list[dict] | None = None) -> list[dict]:
    """Intervalos com os 13 dados (o gabarito da planilha existe para eles)."""
    return [i for i in (intervals() if items is None else items) if i.get("planilha")]
