"""
Reservatórios análogos (k vizinhos mais próximos): entre os intervalos com dados completos da
planilha, os mais parecidos com o caso analisado. Serve de segunda opinião, baseada só em
exemplos reais: "intervalos parecidos com este passaram ou não?".

A distância usa só as propriedades conhecidas do caso, cada uma padronizada pela variação dos
intervalos de referência (escala log para permeabilidade, viscosidade e espessuras).
"""

from __future__ import annotations

import math

import numpy as np

from .parametros import INPUT_BY_KEY, is_range
from .regras import TECHNOLOGIES

DISTANCE_KEYS = (
    "profundidadeM",
    "porosidadePct",
    "permeabilidadeMd",
    "espessuraReservatorioM",
    "seloEspessuraM",
    "grauApi",
)

#: Diferença de fluido conta como uma unidade padronizada.
FLUID_MISMATCH = 1.0


def _point(value: object) -> float | None:
    if value is None:
        return None
    if is_range(value):
        return (value["min"] + value["max"]) / 2
    return float(value)


def _scaled(key: str, value: float) -> float:
    return math.log10(max(value, 1e-9)) if INPUT_BY_KEY[key].log else value


class AnalogFinder:
    def __init__(self, reference: list[dict]):
        self.reference = reference
        self.stats: dict[str, tuple[float, float]] = {}
        for key in DISTANCE_KEYS:
            values = np.array(
                [_scaled(key, v) for i in reference if (v := _point(i["entradas"].get(key))) is not None]
            )
            sd = float(values.std(ddof=1)) if len(values) > 1 else 0.0
            self.stats[key] = (float(values.mean()) if len(values) else 0.0, sd or 1.0)

    def find(self, inputs: dict, k: int = 5, exclude_id: str | None = None) -> dict:
        """Os k análogos mais próximos e o voto deles (excluindo o próprio intervalo, se for um)."""
        used = [key for key in DISTANCE_KEYS if inputs.get(key) is not None]
        if inputs.get("fluido"):
            used.append("fluido")
        if not used:
            return {"analogs": [], "pGo": {t.id: None for t in TECHNOLOGIES}, "usedKeys": used}

        scored = []
        for interval in self.reference:
            if interval["id"] == exclude_id:
                continue
            total, count = 0.0, 0
            for key in DISTANCE_KEYS:
                q, r = _point(inputs.get(key)), _point(interval["entradas"].get(key))
                if q is None or r is None:
                    continue
                total += ((_scaled(key, q) - _scaled(key, r)) / self.stats[key][1]) ** 2
                count += 1
            fluid = interval["entradas"].get("fluido")
            if inputs.get("fluido") and fluid:
                total += 0.0 if inputs["fluido"] == fluid else FLUID_MISMATCH
                count += 1
            distance = math.sqrt(total / count) if count else math.inf
            scored.append({"interval": interval, "distance": distance, "similarity": 1 / (1 + distance)})

        analogs = sorted(scored, key=lambda a: a["distance"])[:k]
        weight = sum(a["similarity"] for a in analogs)
        p_go = {
            t.id: (
                sum(a["similarity"] for a in analogs if not a["interval"]["planilha"][t.id]["descartado"])
                / weight
                if weight
                else None
            )
            for t in TECHNOLOGIES
        }
        return {"analogs": analogs, "pGo": p_go, "usedKeys": used}
