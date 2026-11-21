"""
Partes puras da busca por nome nas camadas da ANP (sem rede).

- `clean_query` valida e normaliza o texto digitado (tamanho, caracteres, acentos);
- `cql_filter` monta o CQL_FILTER do WFS com o texto já escapado (aspas simples dobradas),
  limitado à bacia do site;
- `rank` ordena os resultados (nome igual, depois começando pelo texto, depois contendo);
- `simplify` reduz a geometria antes de mandá-la ao navegador e `bbox` calcula a caixa.
"""

import re
import unicodedata

from .camadas import AnpLayer

MIN_QUERY = 2
MAX_QUERY = 60

#: Letras (com acento), números, espaço e a pontuação dos nomes da ANP ("7-TQ-6-BA",
#: "DIAS D'ÁVILA", "REC-T-69"). Fica de fora "%" (curinga do LIKE), "\" e o resto.
_ALLOWED = re.compile(r"^[\w\s\-'.,/()ºª]+$")
#: "Campo de Candeias" -> "Candeias": os nomes da ANP não têm o prefixo
_PREFIX = re.compile(r"^(?:campo|bacia|bloco|poco)s?(?:\s+(?:de|do|da|dos|das))?\s+", re.IGNORECASE)
_SPACES = re.compile(r"\s+")

#: Tolerância da simplificação (graus; ~30 m) e casas decimais das coordenadas (~1 m)
SIMPLIFY_TOLERANCE = 0.0003
COORD_DECIMALS = 5


class InvalidQuery(ValueError):
    """Texto de busca fora das regras; a mensagem vai para o visitante."""


def strip_accents(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def normalize_name(text: str) -> str:
    """Nome sem acento, sem caixa e sem prefixo ("Campo de Água Grande" -> "agua grande")."""
    text = _SPACES.sub(" ", strip_accents(text).strip().lower())
    return _PREFIX.sub("", text)


def clean_query(raw: str) -> str:
    """Texto da busca pronto para o CQL (sem acento, sem prefixo), ou InvalidQuery."""
    text = _SPACES.sub(" ", raw.strip())
    if len(text) < MIN_QUERY:
        raise InvalidQuery(f"Digite ao menos {MIN_QUERY} caracteres.")
    if len(text) > MAX_QUERY:
        raise InvalidQuery(f"Digite no máximo {MAX_QUERY} caracteres.")
    if not _ALLOWED.match(text) or "_" in text:
        raise InvalidQuery("Use só letras, números, espaço e - ' . , / ( ).")
    cleaned = normalize_name(text)
    # "Campo de" sozinho não sobra nada para buscar
    if len(cleaned) < MIN_QUERY:
        raise InvalidQuery(f"Digite ao menos {MIN_QUERY} caracteres.")
    return cleaned


def cql_literal(text: str) -> str:
    """Texto entre aspas simples do CQL; aspas internas viram duas ('' é o escape do CQL)."""
    return "'" + text.replace("'", "''") + "'"


def _contains(attr: str, text: str) -> str:
    # strStripAccents (função do GeoServer): "agua grande" acha "ÁGUA GRANDE"
    return f"strStripAccents({attr}) ILIKE {cql_literal(f'%{text}%')}"


def cql_filter(layer: AnpLayer, text: str, basin: str) -> str:
    """Filtro do WFS: algum atributo de título contém o texto, e o item é da bacia."""
    by_name = " OR ".join(_contains(attr, text) for attr in layer.title_attrs)
    parts = [f"({by_name})"]
    if layer.basin_attr and basin:
        parts.append(_contains(layer.basin_attr, normalize_name(basin)))
    return " AND ".join(parts)


def basin_filter(layer: AnpLayer, basin: str) -> str:
    """Filtro do WFS: todos os itens da camada na bacia (lista de campos)."""
    if not layer.basin_attr:
        raise ValueError(f"A camada {layer.key} não tem atributo de bacia.")
    return _contains(layer.basin_attr, normalize_name(basin))


def rank(title: str, text: str) -> tuple[int, str]:
    """Chave de ordenação: igual (0), começa com (1), palavra começa com (2), contém (3)."""
    name = normalize_name(title)
    if name == text:
        group = 0
    elif name.startswith(text):
        group = 1
    elif any(word.startswith(text) for word in re.split(r"[\s\-/]+", name)):
        group = 2
    else:
        group = 3
    return group, name


# ---------------------------------------------------------------------------
# Geometria (GeoJSON, lon/lat)
# ---------------------------------------------------------------------------


def _point_line_distance(p, a, b) -> float:
    (px, py), (ax, ay), (bx, by) = p, a, b
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return ((px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2) ** 0.5


def _douglas_peucker(points: list, tolerance: float) -> list:
    """Douglas–Peucker iterativo: mantém só os vértices que desviam mais que a tolerância."""
    if len(points) < 3:
        return list(points)
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        first, last = stack.pop()
        best, index = 0.0, None
        for i in range(first + 1, last):
            distance = _point_line_distance(points[i], points[first], points[last])
            if distance > best:
                best, index = distance, i
        if index is not None and best > tolerance:
            keep[index] = True
            stack += [(first, index), (index, last)]
    return [p for p, k in zip(points, keep, strict=True) if k]


def _round(point) -> list[float]:
    return [round(float(point[0]), COORD_DECIMALS), round(float(point[1]), COORD_DECIMALS)]


def _line(points: list, tolerance: float) -> list:
    return [_round(p) for p in _douglas_peucker(points, tolerance)]


def _ring(points: list, tolerance: float) -> list:
    simplified = _line(points, tolerance)
    # Um anel precisa de ao menos 4 pontos (o último repete o primeiro)
    return simplified if len(simplified) >= 4 else [_round(p) for p in points]


def simplify(geometry: dict | None, tolerance: float = SIMPLIFY_TOLERANCE) -> dict | None:
    """Geometria GeoJSON mais leve (menos vértices e menos casas decimais)."""
    if not geometry:
        return None
    kind, coords = geometry.get("type"), geometry.get("coordinates")
    if coords is None:
        return None
    if kind == "Point":
        return {"type": kind, "coordinates": _round(coords)}
    if kind == "MultiPoint":
        return {"type": kind, "coordinates": [_round(p) for p in coords]}
    if kind == "LineString":
        return {"type": kind, "coordinates": _line(coords, tolerance)}
    if kind == "MultiLineString":
        return {"type": kind, "coordinates": [_line(line, tolerance) for line in coords]}
    if kind == "Polygon":
        return {"type": kind, "coordinates": [_ring(ring, tolerance) for ring in coords]}
    if kind == "MultiPolygon":
        return {
            "type": kind,
            "coordinates": [[_ring(ring, tolerance) for ring in polygon] for polygon in coords],
        }
    return None


def _positions(coords):
    """Todas as posições [lon, lat] de qualquer nível de aninhamento."""
    if coords and isinstance(coords[0], (int, float)):
        yield coords
        return
    for part in coords or ():
        yield from _positions(part)


def bbox(geometry: dict | None) -> list[float] | None:
    """[oeste, sul, leste, norte] da geometria, ou None se não houver."""
    if not geometry or geometry.get("coordinates") is None:
        return None
    points = list(_positions(geometry["coordinates"]))
    if not points:
        return None
    xs = [float(p[0]) for p in points]
    ys = [float(p[1]) for p in points]
    return [round(v, COORD_DECIMALS) for v in (min(xs), min(ys), max(xs), max(ys))]
