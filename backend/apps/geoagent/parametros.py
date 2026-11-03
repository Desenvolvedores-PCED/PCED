"""
Entradas geológicas do agente (aba "Register" da planilha aplicacao_ut.xlsx, colunas J a W) e
os 12 parâmetros que as regras Go/No-Go pontuam.

Os nomes das categorias ficam como na planilha (em inglês), porque as regras comparam
exatamente esses textos. Os rótulos em português servem só para a tela.

Uma entrada numérica é um número ou uma faixa {"min": a, "max": b}; chave ausente = dado
desconhecido.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

NUMERIC_KEYS = (
    "profundidadeM",
    "porosidadePct",
    "permeabilidadeMd",
    "espessuraReservatorioM",
    "seloEspessuraM",
    "grauApi",
    "viscosidadeCp",
)

CATEGORICAL_KEYS = (
    "fluido",
    "seloLitologia",
    "reservatorioLitologia",
    "informacaoCriticaSelo",
    "falhas",
    "fraturas",
)

INPUT_KEYS = NUMERIC_KEYS + CATEGORICAL_KEYS

FLUIDS = ("oleo", "gas", "oleo_gas")

SEAL_LITHOLOGIES = (
    "Shale",
    "Siltstone",
    "Sandstone",
    "Conglomerate",
    "Calcilutite",
    "Claystone",
    "Salt",
    "Anhydrite",
    "Magmatic not fractured",
)

RESERVOIR_LITHOLOGIES = (
    "Sandstone",
    "Shale",
    "Siltstone",
    "Conglomerate",
    "Carbonate",
    "Limestone",
    "Dolemite",
)


@dataclass(frozen=True)
class InputDefinition:
    key: str
    label: str
    unit: str = ""
    #: Categorias aceitas (entradas categóricas).
    options: tuple[str, ...] = ()
    #: Escala logarítmica nos modelos (grandezas que variam em ordens de magnitude).
    log: bool = False
    #: Limites físicos usados ao sortear valores.
    bounds: tuple[float, float] | None = None


INPUTS: tuple[InputDefinition, ...] = (
    InputDefinition("profundidadeM", "Profundidade", "m", log=True, bounds=(100, 5000)),
    InputDefinition("porosidadePct", "Porosidade", "%", bounds=(1, 40)),
    InputDefinition("permeabilidadeMd", "Permeabilidade", "mD", log=True, bounds=(0.001, 10000)),
    InputDefinition("espessuraReservatorioM", "Espessura do reservatório", "m", log=True, bounds=(0.5, 500)),
    InputDefinition("seloEspessuraM", "Espessura do selo", "m", log=True, bounds=(0.5, 500)),
    InputDefinition("grauApi", "Grau API", "°API", bounds=(10, 70)),
    InputDefinition("viscosidadeCp", "Viscosidade", "cP", log=True, bounds=(0.005, 5000)),
    InputDefinition("fluido", "Fluido", options=FLUIDS),
    InputDefinition("seloLitologia", "Litologia do selo", options=SEAL_LITHOLOGIES),
    InputDefinition("reservatorioLitologia", "Litologia do reservatório", options=RESERVOIR_LITHOLOGIES),
    InputDefinition("informacaoCriticaSelo", "Problema relatado no selo", options=("No", "Yes")),
    InputDefinition("falhas", "Falhas", options=("Unfaulted", "Cap Rock faulted", "Reservoir Rock faulted")),
    InputDefinition("fraturas", "Fraturas", options=("No fracture", "Fracture")),
)

INPUT_BY_KEY: dict[str, InputDefinition] = {d.key: d for d in INPUTS}

#: Os 12 parâmetros de geologia pontuados (na ordem da planilha).
PARAMETER_IDS = (
    "seloLitologia",
    "reservatorioLitologia",
    "falhas",
    "fraturas",
    "seloEspessura",
    "espessuraReservatorio",
    "porosidade",
    "profundidade",
    "permeabilidade",
    "viscosidade",
    "grauApi",
    "fluido",
)

PARAMETER_LABELS = {
    "seloLitologia": "Litologia do selo",
    "reservatorioLitologia": "Litologia do reservatório",
    "falhas": "Falhas",
    "fraturas": "Fraturas",
    "seloEspessura": "Espessura do selo",
    "espessuraReservatorio": "Espessura do reservatório",
    "porosidade": "Porosidade",
    "profundidade": "Profundidade",
    "permeabilidade": "Permeabilidade",
    "viscosidade": "Viscosidade",
    "grauApi": "Grau API",
    "fluido": "Tipo de fluido",
}

#: Maior valor numérico aceito numa entrada (evita números absurdos vindos da API).
MAX_NUMERIC = 1e6


def is_range(value: object) -> bool:
    return isinstance(value, dict) and "min" in value and "max" in value


def rule_inputs(entradas: dict) -> dict:
    """Só as 13 entradas das regras (sem a formação, que é descritiva)."""
    return {k: entradas[k] for k in INPUT_KEYS if entradas.get(k) is not None}


def point_value(value: object) -> float | None:
    """Valor pontual de uma entrada numérica (faixas e ausentes não contam)."""
    return float(value) if isinstance(value, int | float) and not isinstance(value, bool) else None


def _number(value: object) -> float:
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise ValueError("deve ser um número")
    number = float(value)
    if not math.isfinite(number) or number < 0 or number > MAX_NUMERIC:
        raise ValueError("deve ser um número entre 0 e 1.000.000")
    return number


def validate_inputs(payload: object) -> dict:
    """
    Confere as entradas recebidas pela API e devolve só as válidas, normalizadas.

    Raises:
        ValueError: com {chave: mensagem} na mensagem quando algum dado é inválido.
    """
    if not isinstance(payload, dict):
        raise ValueError({"entradas": "deve ser um objeto"})
    errors: dict[str, str] = {}
    out: dict = {}
    for key, value in payload.items():
        if value is None:
            continue
        if key not in INPUT_BY_KEY:
            errors[key] = "entrada desconhecida"
            continue
        definition = INPUT_BY_KEY[key]
        if definition.options:
            if value not in definition.options:
                errors[key] = "categoria inválida"
            else:
                out[key] = value
            continue
        try:
            if is_range(value):
                lo, hi = sorted((_number(value["min"]), _number(value["max"])))
                out[key] = lo if lo == hi else {"min": lo, "max": hi}
            else:
                out[key] = _number(value)
        except ValueError as exc:
            errors[key] = str(exc)
    if errors:
        raise ValueError(errors)
    return out
