"""
Conversão dos modelos para o JSON consumido pelo front-end (camada de apresentação).

As chaves seguem exatamente o formato que o site espera (camelCase, herdado do antigo
`data.js`). Separar essa conversão dos modelos permite mudar o banco sem quebrar o site,
e vice-versa — o "contrato" da API fica explícito num só lugar.
"""

from typing import Any

from .models import (
    AcademicPaper,
    CollaborationDemand,
    Field,
    LegalInstrument,
    RegulatoryMilestone,
    ResearchMember,
    ScreeningParameter,
    ScreeningReference,
    ScreeningTechnology,
    Sponsor,
    ThematicModule,
)
from .selectors import SiteContent

Json = dict[str, Any]


def _number(value: float) -> int | float:
    """Mostra 470.0 como 470 (o front-end recebia inteiros)."""
    return int(value) if float(value).is_integer() else value


class SiteContentPresenter:
    """Monta a resposta de GET /api/pced-data/ a partir do conteúdo do banco."""

    def present(self, content: SiteContent) -> Json:
        """Resposta completa, com todas as seções do site."""
        return {
            "researchTeam": [self.member(m) for m in content.team],
            "sponsors": [self.sponsor(s) for s in content.sponsors],
            "fields": [self.field(f) for f in content.fields],
            "thematicModules": [self.module(m) for m in content.modules],
            "screeningTechnologies": [self.technology(t) for t in content.technologies],
            "screeningParameters": [self.parameter(p) for p in content.screening_parameters],
            "screeningReferences": [self.reference(r) for r in content.screening_references],
            "regulatoryMilestones": [self.milestone(m) for m in content.milestones],
            "collaborationDemands": [self.demand(d) for d in content.demands],
            "legalInstrument": self.legal(content.legal),
        }

    @staticmethod
    def member(member: ResearchMember) -> Json:
        return {
            "id": member.slug,
            "nome": member.nome,
            "cargo": member.cargo,
            "instituicao": member.instituicao,
            "bio": member.bio,
            "area": member.area,
        }

    @staticmethod
    def sponsor(sponsor: Sponsor) -> Json:
        return {"nome": sponsor.nome, "desc": sponsor.descricao, "tag": sponsor.tag}

    @staticmethod
    def paper(paper: AcademicPaper) -> Json:
        return {
            "titulo": paper.titulo,
            "tipo": paper.tipo,
            "autor": paper.autor,
            "ano": paper.ano,
            "instituicao": paper.instituicao,
            "resumo": paper.resumo,
            "link": paper.link,
        }

    def field(self, field: Field) -> Json:
        return {
            "id": field.slug,
            "nome": field.nome,
            "tipo": field.tipo,
            "metodoElevacao": field.metodo_elevacao,
            "metodoNome": field.metodo_nome,
            "operador": field.operador,
            "municipio": field.municipio,
            "status": field.status,
            "formacoes": field.formacoes,
            "mapX": _number(field.map_x),
            "mapY": _number(field.map_y),
            "lat": field.latitude,
            "lng": field.longitude,
            "anpData": field.anp_data,
            "reservatorio": field.reservatorio,
            "logistica": field.logistica,
            "academicPapers": [self.paper(p) for p in field.academic_papers.all()],
            "midia": field.midia,
            "rvDisponivel": field.rv_disponivel,
            "rvTipo": field.rv_tipo,
        }

    @staticmethod
    def module(module: ThematicModule) -> Json:
        return {
            "id": module.slug,
            "titulo": module.titulo,
            "icone": module.icone,
            "resumo": module.resumo,
            "topicos": module.topicos,
        }

    @staticmethod
    def technology(tech: ScreeningTechnology) -> Json:
        return {
            "id": tech.slug,
            "nome": tech.nome,
            "descricao": tech.descricao,
            "tag": tech.tag,
            "potencialBacia": tech.potencial_bacia,
            "cor": tech.cor,
            "criteriosBase": tech.criterios_base,
            "dataGaps": tech.data_gaps,
            "maturidade": tech.maturidade,
            "regras": tech.regras,
        }

    @staticmethod
    def parameter(param: ScreeningParameter) -> Json:
        return {
            "id": param.slug,
            "nome": param.nome,
            "tema": param.tema,
            "tipo": param.tipo,
            "unidade": param.unidade,
            "origem": param.origem,
            "sentido": param.sentido,
            "descricao": param.descricao,
        }

    @staticmethod
    def reference(ref: ScreeningReference) -> Json:
        return {"id": ref.slug, "citacao": ref.citacao, "url": ref.url}

    @staticmethod
    def milestone(milestone: RegulatoryMilestone) -> Json:
        return {
            "fase": milestone.fase,
            "titulo": milestone.titulo,
            "prazoMedio": milestone.prazo_medio,
            "orgao": milestone.orgao,
            "descricao": milestone.descricao,
            "entregaveis": milestone.entregaveis,
        }

    @staticmethod
    def demand(demand: CollaborationDemand) -> Json:
        return {
            "id": demand.slug,
            "titulo": demand.titulo,
            "autor": demand.autor,
            "categoria": demand.categoria,
            "status": demand.status,
            "descricao": demand.descricao,
            "interessados": demand.interessados,
            "respostas": [{"de": r.de, "proposta": r.proposta} for r in demand.respostas.all()],
        }

    @staticmethod
    def legal(instrument: LegalInstrument | None) -> Json | None:
        if instrument is None:
            return None
        return {
            "titulo": instrument.titulo,
            "versao": instrument.versao,
            "artigos": [{"num": a.num, "texto": a.texto} for a in instrument.artigos.all()],
        }
