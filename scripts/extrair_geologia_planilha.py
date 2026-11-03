"""Extrai a parte de Geologia da planilha aplicacao_ut.xlsx para o Agente Geológico de ML.

Lê a aba "Register" (colunas J a W: dados geológicos por intervalo de reservatório) e,
nos intervalos com os 13 dados completos, também as notas Go/No-Go que a própria planilha
calculou para as seis tecnologias (EOR-CO2, CCS, CAES, USG NG, USG H2 e USG P2G). Essas
notas servem de gabarito nos testes: o motor de regras do agente (backend/apps/geoagent) tem de reproduzi-las.

Uso (precisa do openpyxl, que não faz parte do requirements do back-end):

    pip install openpyxl
    python scripts/extrair_geologia_planilha.py aplicacao_ut.xlsx

Saída: backend/apps/geoagent/dados/intervalos-reconcavo.json
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "backend/apps/geoagent/dados/intervalos-reconcavo.json"

FIRST_ROW, LAST_ROW = 6, 219

# Colunas de entrada (aba Register)
COLS = {
    "seloLitologia": "J",
    "formacao": "K",
    "reservatorioLitologia": "L",
    "seloEspessuraM": "M",
    "informacaoCriticaSelo": "N",
    "falhas": "O",
    "fraturas": "P",
    "profundidadeM": "Q",
    "espessuraReservatorioM": "R",
    "fluido": "S",
    "grauApi": "T",
    "viscosidadeCp": "U",
    "porosidadePct": "V",
    "permeabilidadeMd": "W",
}
NUMERIC = {
    "seloEspessuraM",
    "profundidadeM",
    "espessuraReservatorioM",
    "grauApi",
    "viscosidadeCp",
    "porosidadePct",
    "permeabilidadeMd",
}
# As 13 entradas que as regras de geologia usam (a formação é só descritiva)
RULE_INPUTS = [k for k in COLS if k != "formacao"]

# Colunas das notas por tecnologia: (primeira nota, coluna "Descarded", coluna "Score Total")
TECH_COLS = {
    "eor_co2": ("X", "AJ", "AK"),
    "ccs": ("AL", "AX", "AY"),
    "caes": ("AZ", "BL", "BM"),
    "usg_ng": ("BN", "BZ", "CA"),
    "usg_h2": ("CB", "CN", "CO"),
    "usg_p2g": ("CP", "DB", "DC"),
}
# Ordem dos 12 parâmetros em cada bloco de notas da planilha
SCORE_ORDER = [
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
]

MISSING_TEXT = {"", "-", "–", "seco", "fechado", "aband.", "none"}
FLUIDS = {
    "oil": "oleo",
    "óleo": "oleo",
    "gas": "gas",
    "gás": "gas",
    "gás não associado": "gas",
    "gás não -associado": "gas",
    "oil and gas": "oleo_gas",
    "óleo e gás": "oleo_gas",
}
NUM = r"\d+(?:\.\d{3})*(?:,\d+)?|\d+(?:\.\d+)?"


def to_float(text: str) -> float:
    """'1.448' (milhar) e '13,3' (decimal) no padrão brasileiro."""
    text = text.strip()
    if "," in text:
        return float(text.replace(".", "").replace(",", "."))
    if re.fullmatch(r"\d{1,3}(\.\d{3})+", text):
        return float(text.replace(".", ""))
    return float(text)


def parse_number(value):
    """Número, faixa {min, max} (ex.: '11 a 15', '15-20', '37 e 42', '1195/1225') ou None."""
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    text = str(value).strip().lstrip("–-").strip()  # '–2176' é cota: vale a profundidade
    if text.lower() in MISSING_TEXT:
        return None
    nums = re.findall(NUM, text)
    if not nums:
        return None
    values = [to_float(n) for n in nums]
    if len(values) == 1:
        return values[0]
    return {"min": min(values), "max": max(values)}


def parse_text(key: str, value):
    if value is None:
        return None
    text = str(value).strip()
    if text.lower() in MISSING_TEXT:
        return None
    if key == "fluido":
        return FLUIDS.get(text.lower())
    return text


def main(path: str) -> None:
    ws = openpyxl.load_workbook(path, data_only=True)["Register"]
    intervals = []
    field = well = None
    for row in range(FIRST_ROW, LAST_ROW + 1):
        cell = lambda col: ws[f"{col}{row}"].value  # noqa: E731
        if cell("B"):
            field = " ".join(str(cell("B")).split())
            well = None
        if cell("G"):
            well = str(cell("G")).strip()
        inputs = {}
        for key, col in COLS.items():
            raw = cell(col)
            value = parse_number(raw) if key in NUMERIC else parse_text(key, raw)
            if value is not None:
                inputs[key] = value
        if not any(k in inputs for k in RULE_INPUTS) or not field:
            continue
        item = {
            "id": f"r{row}",
            "linha": row,
            "campo": field,
            "poco": well,
            "intervalo": " ".join(str(cell("H")).split()) if cell("H") else None,
            "entradas": inputs,
        }
        complete = all(k in inputs and not isinstance(inputs[k], dict) for k in RULE_INPUTS)
        if complete:
            planilha = {}
            for tech, (first, discarded, total) in TECH_COLS.items():
                start = openpyxl.utils.column_index_from_string(first)
                notas = {
                    name: ws.cell(row, start + i).value for i, name in enumerate(SCORE_ORDER)
                }
                planilha[tech] = {
                    "notas": notas,
                    "descartado": cell(discarded) == "Yes",
                    "total": cell(total),
                }
            item["planilha"] = planilha
        intervals.append(item)

    data = {
        "fonte": "aplicacao_ut.xlsx, aba Register (Câmara & Gálvez-Martos, 2022). Dados abertos da ANP.",
        "intervalos": intervals,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    complete = sum("planilha" in i for i in intervals)
    print(f"{len(intervals)} intervalos ({complete} completos) -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else str(ROOT / "aplicacao_ut.xlsx"))
