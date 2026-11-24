"""
Camadas consultáveis do GeoMaps da ANP e como apresentar os atributos de cada uma.

As chaves (pocos, campos...) são as mesmas do front-end (src/domain/map/anpLayers.ts). Cada
camada pode juntar várias camadas do GeoServer (ex.: todos os tipos de duto). Só os atributos
listados aqui vão para o site, já com rótulo em português e na ordem de leitura; o resto
(geometria, ids internos, JSON bruto) fica de fora — exceto no detalhe completo de um item
(`present(..., complete=True)`), que acrescenta os demais atributos com o nome original.

Levantamento dos atributos reais (WFS DescribeFeatureType + GetFeature, novembro de 2026), e de
onde vem cada filtro do mapa (a definição fechada dos filtros está em filtros.py):

- Poços (sisroc:well_view_geoanp, geometria SHAPE, ponto): name, poco_id, bacia_nome, campo_nome,
  categoria, tipo, tipo_grupo, nome_ambiente, titularidade (= conf), profundidade, prof,
  lamina_agua, latitude, longitude, sismica, testemunho_bdep, cadastro, bloco, data_inicio,
  data_termino, data_conclusao, data_inclusao, nome_estado. No Recôncavo: 6.861 poços; categoria
  com 9 valores (desenvolvimento, pioneiro, injecao, extensao, especial, adjacente,
  estratigrafico, jazida_mais_profunda, jazida_mais_rasa); nome_ambiente Terra/Mar; titularidade
  Público/Confidencial; sismica e testemunho_bdep Existe/Não Existe; 120 nomes de campo;
  profundidade de -3.172 a 5.033 m; perfuração de 1937 a 2026. NÃO há operador, situação,
  direção, resultado nem formação/reservatório. O FID é gerado a cada consulta: o id é poco_id.
- Campos (sisroc:field_shp_geoanp, the_geom): NOM_CAMPO, NOM_BACIA, ETAPA (Produção,
  Desenvolvimento, Plano de Avaliação, Em Devolução), FLUIDO_PRI (ÓLEO, GÁS, OUTROS), OPERADOR_C
  (19 no Recôncavo), Localizaca (Terra/TERRA/Terra e Mar), NUM_RODADA (14), AREA, NUM_CONTRA,
  SIG_CAMPO, COD_CAMPO, MED_LAMINA, DAT_DESCOB/DAT_INICIO/DAT_ASSINA (texto dd/mm/aaaa). 95 no
  Recôncavo. FID estável.
- Blocos (sisroc:block_shp_geoanp, the_geom): NOM_BLOCO, COD_BLOCO, NOM_BACIA, OPERADOR_C (8),
  RODADA (5), AMBIENTE (só T), COD_FASE_C (só E), AREA_TOTAL, NUM_DESCOB, NUM_CONTRA,
  DAT_ASSINA. 21 no Recôncavo. FID estável.
- Bacias (sisroc:bacias_gishub_db, SHAPE): name ("Bacia do Recôncavo_Terra"), situacao
  (Terrestre/Marítima), objectid. 72 polígonos. FID gerado: o id é objectid.
- Sísmica 2D/3D (sisroc:sismica2d_view_geoanp / sismica3d_view_geoanp, SHAPE): name, projeto,
  code, operadora, ead, categoria, TIPO_PROC, confidencialidade, tipoLevantamento, tecnologia,
  data_inicio/termino/publicacao. O atributo `bacia` vem sempre vazio: a bacia é filtrada por
  BBOX. 162 levantamentos 2D e 259 3D na caixa do Recôncavo. FID gerado: o id é code.
- Dutos (5 camadas geoanp:*dutos_de_*, the_geom ou GEOM): atributos diferentes em cada uma
  (DUTO/NOME/NOME_DUTO, FLUIDO, TIPO/CLASSIFICA, origem/destino). Sem bacia: filtrados por BBOX.
  O fluido (óleo/gás) e o tipo (escoamento/transferência/transporte) vêm da própria camada.
  Alguns textos vêm com UTF-8 lido como Latin-1 (desfeito em format_value).
- Instalações: UPGN (geoanp:unidade_de_processamento_de_gas_natural, id OGR_FID) e refinarias
  (geoanp:refinarias) respondem ao WFS; geoanp:terminais_de_combustiveis_liquidos não (só WMS):
  terminais aparecem no mapa e no clique, mas não na busca. O tipo vem da camada. Sem bacia: BBOX.
- Reservatório/formação: nenhuma camada do GeoMaps tem. A busca por reservatório usa
  Field.formacoes do conteúdo do site (seed) e leva aos campos da ANP de mesmo nome normalizado
  (ver reservatorios.py).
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
            title_attrs=("DUTO", "NOME", "NOME_DUTO", "TRECHO"),
            attrs=(
                ("TRECHO", "Trecho"),
                ("FLUIDO", "Fluido"),
                ("TIPO", "Tipo"),
                ("CLASSIFICA", "Tipo"),
                ("TIPO_DUTO", "Tipo"),
                ("INST_ORIGEM", "Origem"),
                ("INST_ORIG", "Origem"),
                ("INST_ORIGE", "Origem"),
                ("CONC_ORIG", "Campo de origem"),
                ("MUN_ORIG", "Município de origem"),
                ("MUN_ORIGEM", "Município de origem"),
                ("INST_DEST", "Destino"),
                ("CONC_DEST", "Campo de destino"),
                ("MUN_DEST", "Município de destino"),
                ("DIAM_POL", "Diâmetro (pol)"),
                ("EXTENS_KM", "Extensão (km)"),
                ("EXTENSAOKM", "Extensão (km)"),
                ("OPERADOR", "Operador"),
                ("NOME_OPER", "Operador"),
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
                ("EMPRESA", "Empresa"),
                ("CAPAC_BPD", "Capacidade (barris/dia)"),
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


#: Atributos que nunca vão para o site, nem no detalhe completo (JSON bruto, controle interno)
_HIDDEN = {"json", "creation_date", "modification_date", "camada_id", "feicao_id", "data_inclusao"}


def present(layer: AnpLayer, properties: dict, complete: bool = False) -> dict:
    """
    Converte as propriedades de uma feição da ANP no item que o site exibe.

    complete=True acrescenta, depois dos atributos conhecidos, os demais que a ANP mandou (com o
    nome original como rótulo): é o detalhe completo da janela do item.
    """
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
    if complete:
        known = {attr for attr, _ in layer.attrs} | set(layer.title_attrs) | _HIDDEN
        for attr, raw in properties.items():
            value = format_value(raw)
            if attr in known or value is None or value == title:
                continue
            attributes.append({"chave": attr, "rotulo": attr.replace("_", " ").capitalize(), "valor": value})
    return {"camada": layer.key, "tipo": layer.title, "titulo": title, "atributos": attributes}
