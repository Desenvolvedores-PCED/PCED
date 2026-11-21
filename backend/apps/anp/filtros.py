"""
Definição fechada das modalidades da busca do mapa e dos filtros de cada uma.

O navegador só manda chaves e valores (`pocos.categoria=pioneiro`, `pocos.profundidade_min=500`);
nomes de camadas do GeoServer, atributos e o CQL_FILTER saem só daqui. Tudo é validado (tipo,
tamanho, faixa) e todo texto vai para o CQL entre aspas simples, com as aspas internas dobradas.

Modalidade = o que o visitante escolhe nas abas (Bacias, Campos, Poços...). Cada uma junta uma
ou mais subcamadas do WFS (ex.: Sísmica = 2D + 3D; Dutos = 5 camadas). Os filtros de tipo
`subcamada` não viram CQL: escolhem em quais subcamadas buscar (ex.: Dutos > Fluido > Gás).

De onde vem cada filtro (atributos e valores levantados no GeoServer): ver camadas.py.

Bacia: por padrão tudo fica na Bacia do Recôncavo (settings.ANP_BACIA). Camadas com atributo de
bacia (poços, campos, blocos) comparam o nome; as demais (sísmica, dutos, instalações), cujo
atributo vem vazio ou não existe, usam a caixa (BBOX) da bacia, calculada no cliente.
"""

import math
import re
from dataclasses import dataclass

from . import busca

ESCOLHA = "escolha"
TEXTO = "texto"
NUMERO = "intervalo_numero"
DATA = "intervalo_data"
SUBCAMADA = "subcamada"

#: Limites de paginação da busca
LIMIT_DEFAULT = 20
LIMIT_MAX = 50
PAGE_MAX = 200

_CONTROL = re.compile(r"[\x00-\x1f\x7f]")
_ID = re.compile(r"^(\d{1,2}):([A-Za-z0-9_.\-]{1,120})$")


class InvalidFilter(ValueError):
    """Filtro ou parâmetro fora das regras; a mensagem vai para o visitante."""


@dataclass(frozen=True)
class Subcamada:
    #: Chave em camadas.LAYERS (apresentação dos atributos e camada do mapa)
    camada: str
    #: Nome da camada no GeoServer (o mesmo no WMS e no WFS)
    wfs: str
    #: Tipo mostrado no item ("Oleoduto de escoamento")
    rotulo: str
    #: Coluna da geometria
    geometria: str
    #: Atributos de nome que existem nesta subcamada (busca por texto e ordenação)
    nomes: tuple[str, ...]
    #: Atributo de id estável; None usa o FID do WFS (só quando ele é estável)
    id_attr: str | None = None
    id_numerico: bool = False
    #: Valores dos filtros de subcamada que esta subcamada atende: (chave, valor)
    marcas: tuple[tuple[str, str], ...] = ()
    #: False: só existe no WMS (desenho e clique), não na busca
    buscavel: bool = True


@dataclass(frozen=True)
class Filtro:
    chave: str
    rotulo: str
    tipo: str
    atributo: str | None = None
    #: Datas: "iso" (data do GeoServer) ou "dmy" (texto dd/mm/aaaa, comparado pelo ano)
    formato_data: str = "iso"
    #: Opções fixas (filtros de subcamada): (valor, rótulo)
    opcoes: tuple[tuple[str, str], ...] = ()
    #: Faixa aceita nos intervalos (anos, nas datas)
    faixa: tuple[float, float] = (-1e7, 1e7)


@dataclass(frozen=True)
class Modalidade:
    chave: str
    rotulo: str
    subcamadas: tuple[Subcamada, ...]
    filtros: tuple[Filtro, ...] = ()
    #: Atributo com o nome da bacia; None usa a caixa da bacia (ou, em "bacias", o nome)
    bacia_attr: str | None = None
    #: Outros atributos que também casam com a busca por texto (o poço casa pelo campo)
    nomes_extras: tuple[str, ...] = ()
    #: Atributos do subtítulo, unidos por " • "
    subtitulo: tuple[str, ...] = ()
    #: Atributos que viram selos na lista (1 ou 2)
    selos: tuple[str, ...] = ()

    @property
    def buscaveis(self) -> tuple[Subcamada, ...]:
        return tuple(s for s in self.subcamadas if s.buscavel)

    def filtro(self, chave: str) -> Filtro | None:
        return next((f for f in self.filtros if f.chave == chave), None)


YEARS = (1900, 2100)

_DUTO_NOMES = ("DUTO", "NOME", "NOME_DUTO")

MODALIDADES: dict[str, Modalidade] = {
    m.chave: m
    for m in (
        Modalidade(
            chave="bacias",
            rotulo="Bacias",
            subcamadas=(
                Subcamada(
                    "bacias",
                    "sisroc:bacias_gishub_db",
                    "Bacia sedimentar",
                    "SHAPE",
                    ("name",),
                    id_attr="objectid",
                    id_numerico=True,
                ),
            ),
            filtros=(Filtro("ambiente", "Ambiente", ESCOLHA, "situacao"),),
            subtitulo=("situacao",),
        ),
        Modalidade(
            chave="campos",
            rotulo="Campos",
            subcamadas=(
                Subcamada(
                    "campos", "sisroc:field_shp_geoanp", "Campo de produção", "the_geom", ("NOM_CAMPO",)
                ),
            ),
            filtros=(
                Filtro("etapa", "Etapa", ESCOLHA, "ETAPA"),
                Filtro("fluido", "Fluido principal", ESCOLHA, "FLUIDO_PRI"),
                Filtro("operador", "Operador", ESCOLHA, "OPERADOR_C"),
                Filtro("ambiente", "Ambiente", ESCOLHA, "Localizaca"),
                Filtro("rodada", "Rodada", ESCOLHA, "NUM_RODADA"),
                Filtro("inicio_producao", "Início da produção (ano)", DATA, "DAT_INICIO", "dmy", faixa=YEARS),
            ),
            bacia_attr="NOM_BACIA",
            subtitulo=("OPERADOR_C", "NOM_BACIA"),
            selos=("FLUIDO_PRI", "ETAPA"),
        ),
        Modalidade(
            chave="pocos",
            rotulo="Poços",
            subcamadas=(
                Subcamada(
                    "pocos",
                    "sisroc:well_view_geoanp",
                    "Poço",
                    "SHAPE",
                    ("name",),
                    id_attr="poco_id",
                    id_numerico=True,
                ),
            ),
            filtros=(
                Filtro("categoria", "Categoria", ESCOLHA, "categoria"),
                Filtro("ambiente", "Ambiente", ESCOLHA, "nome_ambiente"),
                Filtro("titularidade", "Titularidade", ESCOLHA, "titularidade"),
                Filtro("campo", "Campo", ESCOLHA, "campo_nome"),
                Filtro("profundidade", "Profundidade (m)", NUMERO, "profundidade", faixa=(-10000, 15000)),
                Filtro("perfuracao", "Início da perfuração (ano)", DATA, "data_inicio", faixa=YEARS),
                Filtro("testemunho", "Testemunho (BDEP)", ESCOLHA, "testemunho_bdep"),
                Filtro("sismica", "Sísmica", ESCOLHA, "sismica"),
            ),
            bacia_attr="bacia_nome",
            nomes_extras=("campo_nome",),
            subtitulo=("campo_nome", "bacia_nome"),
            selos=("categoria", "nome_ambiente"),
        ),
        Modalidade(
            chave="blocos",
            rotulo="Blocos",
            subcamadas=(
                Subcamada(
                    "blocos",
                    "sisroc:block_shp_geoanp",
                    "Bloco exploratório",
                    "the_geom",
                    ("NOM_BLOCO", "COD_BLOCO"),
                ),
            ),
            filtros=(
                Filtro("operador", "Operador", ESCOLHA, "OPERADOR_C"),
                Filtro("rodada", "Rodada", ESCOLHA, "RODADA"),
            ),
            bacia_attr="NOM_BACIA",
            subtitulo=("OPERADOR_C", "NOM_BACIA"),
            selos=("RODADA",),
        ),
        Modalidade(
            chave="sismica",
            rotulo="Sísmica",
            subcamadas=(
                Subcamada(
                    "sismica2d",
                    "sisroc:sismica2d_view_geoanp",
                    "Sísmica 2D",
                    "SHAPE",
                    ("name", "projeto"),
                    id_attr="code",
                    marcas=(("dimensao", "2d"),),
                ),
                Subcamada(
                    "sismica3d",
                    "sisroc:sismica3d_view_geoanp",
                    "Sísmica 3D",
                    "SHAPE",
                    ("name", "projeto"),
                    id_attr="code",
                    marcas=(("dimensao", "3d"),),
                ),
            ),
            filtros=(
                Filtro("dimensao", "Levantamento", SUBCAMADA, opcoes=(("2d", "2D"), ("3d", "3D"))),
                Filtro("operadora", "Operadora", ESCOLHA, "operadora"),
                Filtro("empresa", "Empresa de aquisição", ESCOLHA, "ead"),
                Filtro("processamento", "Processamento", ESCOLHA, "TIPO_PROC"),
                Filtro("confidencialidade", "Confidencialidade", ESCOLHA, "confidencialidade"),
                Filtro("periodo", "Início do levantamento (ano)", DATA, "data_inicio", faixa=YEARS),
            ),
            subtitulo=("operadora", "ead"),
            selos=("TIPO_PROC",),
        ),
        Modalidade(
            chave="dutos",
            rotulo="Dutos",
            subcamadas=(
                Subcamada(
                    "dutos",
                    "geoanp:oleodutos_de_escoamento",
                    "Oleoduto de escoamento",
                    "the_geom",
                    _DUTO_NOMES[:1],
                    marcas=(("fluido", "oleo"), ("tipo", "escoamento")),
                ),
                Subcamada(
                    "dutos",
                    "geoanp:oleodutos_de_transferencia",
                    "Duto de transferência",
                    "the_geom",
                    ("NOME",),
                    marcas=(("fluido", "oleo"), ("tipo", "transferencia")),
                ),
                Subcamada(
                    "dutos",
                    "geoanp:oleodutos_de_transporte",
                    "Oleoduto de transporte",
                    "the_geom",
                    ("NOME",),
                    marcas=(("fluido", "oleo"), ("tipo", "transporte")),
                ),
                Subcamada(
                    "dutos",
                    "geoanp:gasodutos_de_escoamento",
                    "Gasoduto de escoamento",
                    "the_geom",
                    ("NOME_DUTO",),
                    marcas=(("fluido", "gas"), ("tipo", "escoamento")),
                ),
                Subcamada(
                    "dutos",
                    "geoanp:gasodutos_de_transporte",
                    "Gasoduto de transporte",
                    "GEOM",
                    ("DUTO", "TRECHO"),
                    marcas=(("fluido", "gas"), ("tipo", "transporte")),
                ),
            ),
            filtros=(
                Filtro("fluido", "Fluido", SUBCAMADA, opcoes=(("oleo", "Óleo e derivados"), ("gas", "Gás"))),
                Filtro(
                    "tipo",
                    "Tipo",
                    SUBCAMADA,
                    opcoes=(
                        ("escoamento", "Escoamento"),
                        ("transferencia", "Transferência"),
                        ("transporte", "Transporte"),
                    ),
                ),
            ),
            subtitulo=("INST_ORIGEM", "INST_ORIG", "INST_ORIGE", "INST_DEST"),
            selos=("FLUIDO",),
        ),
        Modalidade(
            chave="instalacoes",
            rotulo="Instalações",
            subcamadas=(
                Subcamada(
                    "instalacoes",
                    "geoanp:unidade_de_processamento_de_gas_natural",
                    "UPGN",
                    "GEOM",
                    ("NOME",),
                    id_attr="OGR_FID",
                    id_numerico=True,
                    marcas=(("tipo", "upgn"),),
                ),
                Subcamada(
                    "instalacoes",
                    "geoanp:refinarias",
                    "Refinaria",
                    "GEOM",
                    ("NOME",),
                    marcas=(("tipo", "refinaria"),),
                ),
                # Só no WMS: o WFS da ANP devolve erro para esta camada
                Subcamada(
                    "instalacoes",
                    "geoanp:terminais_de_combustiveis_liquidos",
                    "Terminal",
                    "GEOM",
                    ("NOME",),
                    marcas=(("tipo", "terminal"),),
                    buscavel=False,
                ),
            ),
            filtros=(
                Filtro("tipo", "Tipo", SUBCAMADA, opcoes=(("upgn", "UPGN"), ("refinaria", "Refinaria"))),
            ),
            subtitulo=("MUNICIPIO", "ESTADO", "UF"),
        ),
    )
}


# ---------------------------------------------------------------------------
# Leitura e validação dos parâmetros
# ---------------------------------------------------------------------------


def _text(value: str, label: str, max_length: int = 120) -> str:
    text = value.strip()
    if not text or len(text) > max_length or _CONTROL.search(text):
        raise InvalidFilter(f"Valor inválido em {label}.")
    return text


def _number(value: str, label: str, faixa: tuple[float, float], integer: bool = False) -> float | None:
    if value.strip() == "":
        return None
    try:
        number = int(value) if integer else float(value)
    except ValueError:
        raise InvalidFilter(f"{label}: informe um número.") from None
    if not math.isfinite(number) or not faixa[0] <= number <= faixa[1]:
        raise InvalidFilter(f"{label}: fora da faixa permitida.")
    return number


def parse_modalidades(raw: str) -> list[str]:
    keys = list(dict.fromkeys(k for k in raw.split(",") if k)) or list(MODALIDADES)
    if any(k not in MODALIDADES for k in keys):
        raise InvalidFilter("Modalidade desconhecida.")
    return keys


def parse_filters(params, allowed_extra: set[str]) -> dict[str, dict[str, object]]:
    """
    Filtros da URL por modalidade: {"pocos": {"categoria": "pioneiro", "profundidade": (500, None)}}.

    Qualquer parâmetro que não seja de `allowed_extra` nem um filtro conhecido é rejeitado.
    """
    result: dict[str, dict[str, object]] = {}
    ranges: dict[tuple[str, str], dict[str, str]] = {}
    for name in params:
        if name in allowed_extra:
            continue
        mod_key, _, key = name.partition(".")
        mod = MODALIDADES.get(mod_key)
        base, _, bound = key.rpartition("_") if key.endswith(("_min", "_max")) else (key, "", "")
        filtro = mod.filtro(base) if mod else None
        if not filtro:
            raise InvalidFilter(f"Filtro desconhecido: {name[:40]}.")
        value = params.get(name, "")
        if filtro.tipo in (NUMERO, DATA):
            if bound not in ("min", "max"):
                raise InvalidFilter(f"Filtro desconhecido: {name[:40]}.")
            ranges.setdefault((mod_key, base), {})[bound] = value
            continue
        if bound:
            raise InvalidFilter(f"Filtro desconhecido: {name[:40]}.")
        if filtro.tipo == SUBCAMADA:
            if value not in {v for v, _ in filtro.opcoes}:
                raise InvalidFilter(f"Opção inválida em {filtro.rotulo}.")
            result.setdefault(mod_key, {})[base] = value
        elif filtro.tipo == ESCOLHA:
            result.setdefault(mod_key, {})[base] = _text(value, filtro.rotulo)
        else:  # TEXTO
            text = _text(value, filtro.rotulo, busca.MAX_QUERY)
            result.setdefault(mod_key, {})[base] = busca.strip_accents(text).lower()

    for (mod_key, base), bounds in ranges.items():
        filtro = MODALIDADES[mod_key].filtro(base)
        integer = filtro.tipo == DATA
        low = _number(bounds.get("min", ""), filtro.rotulo, filtro.faixa, integer)
        high = _number(bounds.get("max", ""), filtro.rotulo, filtro.faixa, integer)
        if low is None and high is None:
            continue
        if low is not None and high is not None and low > high:
            raise InvalidFilter(f"{filtro.rotulo}: o mínimo é maior que o máximo.")
        result.setdefault(mod_key, {})[base] = (low, high)
    return result


def parse_page(params) -> tuple[int, int]:
    """(página a partir de 1, itens por página)."""
    try:
        page = int(params.get("pagina", "1"))
        limit = int(params.get("limite", str(LIMIT_DEFAULT)))
    except ValueError:
        raise InvalidFilter("pagina e limite devem ser inteiros.") from None
    if not 1 <= page <= PAGE_MAX or not 1 <= limit <= LIMIT_MAX:
        raise InvalidFilter(f"pagina de 1 a {PAGE_MAX} e limite de 1 a {LIMIT_MAX}.")
    return page, limit


def parse_item_id(mod: Modalidade, raw: str) -> tuple[int, Subcamada, str]:
    """'0:120517' -> (índice, subcamada, valor do id), validando contra a subcamada."""
    match = _ID.match(raw or "")
    if not match:
        raise InvalidFilter("id inválido.")
    index, value = int(match.group(1)), match.group(2)
    if index >= len(mod.subcamadas) or not mod.subcamadas[index].buscavel:
        raise InvalidFilter("id inválido.")
    sub = mod.subcamadas[index]
    if sub.id_numerico and not value.isdigit():
        raise InvalidFilter("id inválido.")
    return index, sub, value


def item_id(index: int, sub: Subcamada, feature: dict) -> str | None:
    """Id estável de uma feição: atributo de id ou, sem ele, o FID do WFS."""
    if sub.id_attr:
        raw = (feature.get("properties") or {}).get(sub.id_attr)
        if raw is None or raw == "":
            return None
        if sub.id_numerico:
            try:
                raw = int(float(raw))
            except (TypeError, ValueError):
                return None
        value = str(raw)
    else:
        value = str(feature.get("id") or "")
    return f"{index}:{value}" if _ID.match(f"{index}:{value}") else None


# ---------------------------------------------------------------------------
# CQL
# ---------------------------------------------------------------------------


def _ilike(attr: str, pattern: str) -> str:
    return f"strStripAccents({attr}) ILIKE {busca.cql_literal(pattern)}"


def _num(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else repr(float(value))


def basin_cql(mod: Modalidade, sub: Subcamada, basin: str, bbox: list[float] | None) -> str | None:
    """Restrição à bacia: nome da bacia no atributo, nome do polígono (bacias) ou caixa."""
    name = busca.normalize_name(basin)
    if mod.bacia_attr:
        return _ilike(mod.bacia_attr, name)
    if mod.chave == "bacias":
        # "Bacia do Recôncavo", "Bacia do Recôncavo_Terra", "Bacia do Recôncavo_Mar"
        return (
            "(" + " OR ".join(_ilike("name", f"% {name}{suffix}") for suffix in ("", "_terra", "_mar")) + ")"
        )
    if bbox:
        west, south, east, north = bbox
        return f"BBOX({sub.geometria},{_num(west)},{_num(south)},{_num(east)},{_num(north)},'EPSG:4326')"
    return None


def filter_cql(filtro: Filtro, value) -> str:
    attr = filtro.atributo
    if filtro.tipo == ESCOLHA:
        return f"{attr} = {busca.cql_literal(value)}"
    if filtro.tipo == TEXTO:
        return _ilike(attr, f"%{value}%")
    low, high = value
    parts = []
    if filtro.tipo == NUMERO:
        if low is not None:
            parts.append(f"{attr} >= {_num(low)}")
        if high is not None:
            parts.append(f"{attr} <= {_num(high)}")
    elif filtro.formato_data == "dmy":
        year = f"parseInt(strSubstring({attr}, 6, 10))"
        if low is not None:
            parts.append(f"{year} >= {int(low)}")
        if high is not None:
            parts.append(f"{year} <= {int(high)}")
    else:
        if low is not None:
            parts.append(f"{attr} >= '{int(low):04d}-01-01'")
        if high is not None:
            parts.append(f"{attr} < '{int(high) + 1:04d}-01-01'")
    return " AND ".join(parts)


def selected_subs(mod: Modalidade, filters: dict[str, object]) -> list[tuple[int, Subcamada]]:
    """Subcamadas buscáveis que atendem aos filtros de subcamada (com o índice de cada uma)."""
    chosen = []
    for index, sub in enumerate(mod.subcamadas):
        if not sub.buscavel:
            continue
        marks = dict(sub.marcas)
        if all(
            marks.get(f.chave) == filters[f.chave]
            for f in mod.filtros
            if f.tipo == SUBCAMADA and f.chave in filters
        ):
            chosen.append((index, sub))
    return chosen


def build_cql(
    mod: Modalidade,
    sub: Subcamada,
    *,
    text: str | None,
    filters: dict[str, object],
    basin_part: str | None,
    extra_names: tuple[str, ...] = (),
) -> str:
    """
    CQL_FILTER completo de uma subcamada: bacia AND (nome contém o texto OR é um dos campos
    achados pelo reservatório) AND cada filtro. Sem nada, "INCLUDE" (tudo).
    """
    parts = []
    if basin_part:
        parts.append(basin_part)
    if text:
        names = [_ilike(attr, f"%{text}%") for attr in (*sub.nomes, *mod.nomes_extras)]
        names += [_ilike(sub.nomes[0], name) for name in extra_names]
        parts.append("(" + " OR ".join(names) + ")")
    for filtro in mod.filtros:
        if filtro.tipo != SUBCAMADA and filtro.chave in filters:
            cql = filter_cql(filtro, filters[filtro.chave])
            if cql:
                parts.append(f"({cql})" if " OR " in cql else cql)
    return " AND ".join(parts) or "INCLUDE"
