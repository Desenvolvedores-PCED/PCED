"""
Validação do progresso de aprendizagem enviado pelo site (Área do aluno).

Todo dado de fora é suspeito: aqui o JSON é reduzido às chaves e formatos conhecidos, com
limites de tamanho. As regras espelham o LearningProgressStore do front-end.
"""

import re
from urllib.parse import urlparse

MAX_MODULES = 100
MAX_DAYS = 400
MAX_ACTIVITIES = 1000
ACTIVITY_TYPES = {"simulador-rv", "relatorio-screening", "relatorio-agente"}
PROFILE_LIMITS = {"bio": 400, "interests": 200, "link": 300}

_DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_ID = re.compile(r"^[\w-]{1,80}$")


def _strings(value, pattern: re.Pattern, limit: int) -> list[str]:
    if not isinstance(value, list):
        return []
    result: list[str] = []
    for item in value:
        if isinstance(item, str) and pattern.match(item) and item not in result:
            result.append(item)
        if len(result) >= limit:
            break
    return result


def _safe_link(value: str) -> str:
    parsed = urlparse(value)
    return value if parsed.scheme == "https" and parsed.netloc else ""


def clean_progress(data) -> dict:
    """Devolve só o que é válido do progresso recebido (nunca lança erro)."""
    if not isinstance(data, dict):
        data = {}

    activities = []
    seen = set()
    for item in data.get("activities") or []:
        if not isinstance(item, dict):
            continue
        kind, day = item.get("type"), item.get("day")
        if kind in ACTIVITY_TYPES and isinstance(day, str) and _DAY.match(day) and (kind, day) not in seen:
            seen.add((kind, day))
            activities.append({"type": kind, "day": day})
        if len(activities) >= MAX_ACTIVITIES:
            break

    raw_profile = data.get("profile") if isinstance(data.get("profile"), dict) else {}
    profile = {}
    for key, limit in PROFILE_LIMITS.items():
        value = raw_profile.get(key)
        profile[key] = " ".join(value.split())[:limit] if isinstance(value, str) else ""
    profile["link"] = _safe_link(profile["link"])

    return {
        "completedModules": _strings(data.get("completedModules"), _ID, MAX_MODULES),
        "accessDays": sorted(_strings(data.get("accessDays"), _DAY, MAX_DAYS), reverse=True),
        "activities": sorted(activities, key=lambda a: a["day"], reverse=True),
        "profile": profile,
    }
