"""
Camadas consultáveis do GeoMaps da ANP e como apresentar os atributos de cada uma.

As chaves (pocos, campos...) são as mesmas do front-end (src/domain/map/anpLayers.ts). Cada
camada pode juntar várias camadas do GeoServer (ex.: todos os tipos de duto). Só os atributos
listados aqui vão para o site, já com rótulo em português e na ordem de leitura; o resto
(geometria, ids internos, JSON bruto) fica de fora.
"""

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class AnpLayer:
    key: str
    title: str
    #: Nomes das camadas no GeoServer da ANP
    wms: tuple[str, ...]
    #: Atributos que viram o título do item, na ordem de preferência
    title_attrs: tuple[str, ...]
    #: (atributo, rótulo); atributos ausentes ou vazios são pulados
    attrs: tuple[tuple[str, str], ...]
    #: Troca "_" por " – " no título (ex.: "Bacia do Recôncavo_Terra")
    underscore_title: bool = False
    #: Coluna da geometria no WFS; só camadas com ela entram na busca por nome
    geometry: str | None = None
    #: Atributo com o nome da bacia, usado para limitar a busca à bacia do site
    basin_attr: str | None = None


LAYERS: dict[str, AnpLayer] = {
    layer.key: layer
    for layer in (
        AnpLayer(
            key="bacias",
            title="Bacia sedimentar",
            wms=("sisroc:bacias_gishub_db",),
            title_attrs=("name",),
            attrs=(("situacao", "Ambiente"),),
            underscore_title=True,
            geometry="SHAPE",
            basin_attr="name",
        ),
        AnpLayer(
            key="pocos",
            title="Poço",
            wms=("sisroc:well_view_geoanp",),
            title_attrs=("name",),
            attrs=(
                ("campo_nome", "Campo"),
                ("bacia_nome", "Bacia"),
                ("categoria", "Categoria"),
                ("profundidade", "Profundidade (m)"),
                ("lamina_agua", "Lâmina d'água (m)"),
                ("nome_ambiente", "Ambiente"),
                ("titularidade", "Titularidade"),
                ("data_inicio", "Início da perfuração"),
                ("data_conclusao", "Conclusão"),
                ("sismica", "Sísmica"),
                ("testemunho_bdep", "Testemunho (BDEP)"),
                ("cadastro", "Cadastro ANP"),
                ("latitude", "Latitude"),
                ("longitude", "Longitude"),
            ),
            geometry="SHAPE",
            basin_attr="bacia_nome",
        ),
        AnpLayer(
            key="campos",
            title="Campo de produção",
            wms=("sisroc:field_shp_geoanp",),
            title_attrs=("NOM_CAMPO",),
            attrs=(
                ("ETAPA", "Etapa"),
                ("FLUIDO_PRI", "Fluido principal"),
                ("OPERADOR_C", "Operador"),
                ("NOM_BACIA", "Bacia"),
                ("Localizaca", "Ambiente"),
                ("AREA", "Área (km²)"),
                ("DAT_DESCOB", "Descoberta"),
                ("DAT_INICIO", "Início da produção"),
                ("NUM_RODADA", "Rodada"),
                ("SIG_CAMPO", "Sigla"),
                ("NUM_CONTRA", "Contrato"),
            ),
            geometry="the_geom",
            basin_attr="NOM_BACIA",
        ),
        AnpLayer(
            key="blocos",
            title="Bloco exploratório",
            wms=("sisroc:block_shp_geoanp",),
            title_attrs=("NOM_BLOCO", "COD_BLOCO"),
            attrs=(
                ("OPERADOR_C", "Operador"),
                ("NOM_BACIA", "Bacia"),
                ("RODADA", "Rodada"),
                ("DAT_ASSINA", "Assinatura do contrato"),
                ("AREA_TOTAL", "Área (km²)"),
                ("NUM_DESCOB", "Descobertas"),
                ("NUM_CONTRA", "Contrato"),
            ),
            geometry="the_geom",
            basin_attr="NOM_BACIA",
        ),
        AnpLayer(
            key="sismica2d",
            title="Levantamento sísmico 2D",
            wms=("sisroc:sismica2d_view_geoanp",),
            title_attrs=("name", "projeto"),
            attrs=(
                ("operadora", "Operadora"),
                ("ead", "Empresa de aquisição"),
                ("categoria", "Categoria"),
                ("TIPO_PROC", "Processamento"),
                ("confidencialidade", "Confidencialidade"),
                ("data_inicio", "Início"),
                ("data_termino", "Término"),
                ("data_publicacao", "Publicação"),
            ),
        ),
        AnpLayer(
            key="sismica3d",
            title="Levantamento sísmico 3D",
            wms=("sisroc:sismica3d_view_geoanp",),
            title_attrs=("name", "projeto"),
            attrs=(
                ("operadora", "Operadora"),
                ("ead", "Empresa de aquisição"),
                ("categoria", "Categoria"),
                ("TIPO_PROC", "Processamento"),
                ("confidencialidade", "Confidencialidade"),
                ("data_inicio", "Início"),
                ("data_termino", "Término"),
                ("data_publicacao", "Publicação"),
            ),
        ),
        AnpLayer(
            key="dutos",
            title="Duto",
            wms=(
                "geoanp:oleodutos_de_escoamento",
                "geoanp:oleodutos_de_transferencia",
                "geoanp:oleodutos_de_transporte",
                "geoanp:gasodutos_de_escoamento",
                "geoanp:gasodutos_de_transporte",
            ),
            title_attrs=("DUTO", "TRECHO"),
            attrs=(
                ("TRECHO", "Trecho"),
                ("FLUIDO", "Fluido"),
                ("TIPO", "Tipo"),
                ("CLASSIFICA", "Tipo"),
                ("INST_ORIGEM", "Origem"),
                ("INST_ORIG", "Origem"),
                ("CONC_ORIG", "Campo de origem"),
                ("MUN_ORIG", "Município de origem"),
                ("INST_DEST", "Destino"),
                ("CONC_DEST", "Campo de destino"),
                ("MUN_DEST", "Município de destino"),
                ("DIAM_POL", "Diâmetro (pol)"),
                ("EXTENS_KM", "Extensão (km)"),
                ("OPERADOR", "Operador"),
                ("PROPRIET", "Proprietário"),
            ),
        ),
        AnpLayer(
            key="instalacoes",
            title="Instalação",
            wms=(
                "geoanp:unidade_de_processamento_de_gas_natural",
                "geoanp:refinarias",
                "geoanp:terminais_de_combustiveis_liquidos",
            ),
            title_attrs=("NOME", "RAZAO_SOCI"),
            attrs=(
                ("TIPO", "Tipo"),
                ("RAZAO_SOCI", "Empresa"),
                ("MUNICIPIO", "Município"),
                ("ESTADO", "UF"),
                ("UF", "UF"),
                ("SITUACAO_A", "Situação"),
                ("TITULARIDA", "Autorização"),
                ("AUTORIZACA", "Autorização"),
            ),
        ),
    )
}

#: Camadas da busca por nome, na ordem dos grupos de resultados (todas têm `geometry`)
SEARCH_LAYERS: tuple[str, ...] = ("pocos", "campos", "bacias", "blocos")

_ISO_DATE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?:[TZ].*)?$")
_EMPTY = {"", "-", "null", "(NÃO INFORMADO)"}


def _fix_encoding(text: str) -> str:
    """Algumas camadas da ANP vêm com UTF-8 lido como Latin-1 ("EstaÃ§Ã£o"); desfaz isso."""
    if "Ã" not in text and "Â" not in text:
        return text
    try:
        return text.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return text


def format_value(value) -> str | None:
    """Valor pronto para exibir, ou None se estiver vazio."""
    if value is None or isinstance(value, (dict, list)):
        return None
    if isinstance(value, bool):
        return "Sim" if value else "Não"
    if isinstance(value, float):
        text = f"{value:.4f}".rstrip("0").rstrip(".")
    else:
        text = _fix_encoding(str(value).strip())
    if text in _EMPTY:
        return None
    match = _ISO_DATE.match(text)
    if match:
        year, month, day = match.groups()
        return f"{day}/{month}/{year}"
    return text


def present(layer: AnpLayer, properties: dict) -> dict:
    """Converte as propriedades de uma feição da ANP no item que o site exibe."""
    title = next((v for v in (format_value(properties.get(a)) for a in layer.title_attrs) if v), layer.title)
    if layer.underscore_title:
        title = title.replace("_", " – ")
    attributes = []
    seen_labels = set()
    for attr, label in layer.attrs:
        value = format_value(properties.get(attr))
        if value is None or label in seen_labels or value == title:
            continue
        seen_labels.add(label)
        # "chave" é o nome do atributo na ANP: o site usa para montar a grade da gaveta
        attributes.append({"chave": attr, "rotulo": label, "valor": value})
    return {"camada": layer.key, "tipo": layer.title, "titulo": title, "atributos": attributes}
