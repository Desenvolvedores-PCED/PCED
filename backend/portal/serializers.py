"""
Conversão dos modelos para o formato JSON consumido pelo front-end.

As chaves seguem exatamente o formato do antigo `PCED_DATA` (camelCase),
para que o código de renderização do front-end continue o mesmo.
"""


def member_to_dict(m):
    return {
        "id": m.slug,
        "nome": m.nome,
        "cargo": m.cargo,
        "instituicao": m.instituicao,
        "bio": m.bio,
        "area": m.area,
    }


def sponsor_to_dict(s):
    return {"nome": s.nome, "desc": s.descricao, "tag": s.tag}


def paper_to_dict(p):
    return {
        "titulo": p.titulo,
        "tipo": p.tipo,
        "autor": p.autor,
        "ano": p.ano,
        "instituicao": p.instituicao,
        "resumo": p.resumo,
        "link": p.link,
    }


def _number(value):
    return int(value) if float(value).is_integer() else value


def field_to_dict(f):
    return {
        "id": f.slug,
        "nome": f.nome,
        "tipo": f.tipo,
        "metodoElevacao": f.metodo_elevacao,
        "metodoNome": f.metodo_nome,
        "operador": f.operador,
        "municipio": f.municipio,
        "status": f.status,
        "formacoes": f.formacoes,
        "mapX": _number(f.map_x),
        "mapY": _number(f.map_y),
        "anpData": f.anp_data,
        "logistica": f.logistica,
        "academicPapers": [paper_to_dict(p) for p in f.academic_papers.all()],
        "midia": f.midia,
        "rvDisponivel": f.rv_disponivel,
        "rvTipo": f.rv_tipo,
    }


def module_to_dict(m):
    return {
        "id": m.slug,
        "titulo": m.titulo,
        "icone": m.icone,
        "resumo": m.resumo,
        "topicos": m.topicos,
    }


def technology_to_dict(t):
    return {
        "id": t.slug,
        "nome": t.nome,
        "descricao": t.descricao,
        "tag": t.tag,
        "potencialBacia": t.potencial_bacia,
        "cor": t.cor,
        "criteriosBase": t.criterios_base,
        "dataGaps": t.data_gaps,
    }


def milestone_to_dict(m):
    return {
        "fase": m.fase,
        "titulo": m.titulo,
        "prazoMedio": m.prazo_medio,
        "orgao": m.orgao,
        "descricao": m.descricao,
        "entregaveis": m.entregaveis,
    }


def demand_to_dict(d):
    return {
        "id": d.slug,
        "titulo": d.titulo,
        "autor": d.autor,
        "categoria": d.categoria,
        "status": d.status,
        "descricao": d.descricao,
        "interessados": d.interessados,
        "respostas": [{"de": r.de, "proposta": r.proposta} for r in d.respostas.all()],
    }


def legal_to_dict(instrument):
    if instrument is None:
        return None
    return {
        "titulo": instrument.titulo,
        "versao": instrument.versao,
        "artigos": [{"num": a.num, "texto": a.texto} for a in instrument.artigos.all()],
    }
