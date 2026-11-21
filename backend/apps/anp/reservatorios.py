"""
Busca por reservatório/formação.

Nenhuma camada do GeoMaps da ANP tem formação produtora ou reservatório (ver camadas.py). Por
isso a busca usa o conteúdo do site: Field.formacoes (ex.: "Sergi e Candeias"). Quem buscar
"Sergi" chega aos campos da ANP com o mesmo nome normalizado dos campos do site que produzem
nessa formação ("Campo de Miranga" -> MIRANGA).
"""

from . import busca


def match_formations(text: str, rows) -> dict[str, str]:
    """
    Campos cuja formação contém o texto: {nome normalizado do campo: formações}.

    rows: pares (nome do campo, formações) do conteúdo do site; text: já limpo (clean_query).
    """
    found = {}
    for name, formations in rows:
        if formations and text in busca.strip_accents(formations).lower():
            found[busca.normalize_name(name)] = formations
    return found


def fields_by_formation(text: str) -> dict[str, str]:
    """Campos do site (banco) cuja formação contém o texto."""
    from apps.conteudo.models import Field

    return match_formations(text, Field.objects.values_list("nome", "formacoes"))
