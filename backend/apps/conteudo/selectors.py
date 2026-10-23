"""
Consultas de leitura do conteúdo (camada "selectors").

Concentrar as consultas aqui evita que views e serviços repitam filtros e esqueçam
otimizações como `prefetch_related` (que busca registros relacionados numa só consulta,
em vez de uma consulta por item — o problema conhecido como "N+1").
"""

from dataclasses import dataclass

from django.db.models import QuerySet

from .models import (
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


def active_legal_instrument() -> LegalInstrument | None:
    """Termo jurídico em vigor (o ativo mais recente), com os artigos já carregados."""
    return LegalInstrument.objects.filter(ativo=True).prefetch_related("artigos").first()


def fields_with_papers() -> QuerySet[Field]:
    """Campos com os trabalhos acadêmicos já carregados."""
    return Field.objects.prefetch_related("academic_papers")


def demands_with_responses() -> QuerySet[CollaborationDemand]:
    """Demandas de colaboração com as propostas já carregadas."""
    return CollaborationDemand.objects.prefetch_related("respostas")


@dataclass(frozen=True)
class SiteContent:
    """Todo o conteúdo exibido no site, reunido para a API montar a resposta."""

    team: QuerySet[ResearchMember]
    sponsors: QuerySet[Sponsor]
    fields: QuerySet[Field]
    modules: QuerySet[ThematicModule]
    technologies: QuerySet[ScreeningTechnology]
    screening_parameters: QuerySet[ScreeningParameter]
    screening_references: QuerySet[ScreeningReference]
    milestones: QuerySet[RegulatoryMilestone]
    demands: QuerySet[CollaborationDemand]
    legal: LegalInstrument | None


def site_content() -> SiteContent:
    """Reúne as consultas de todas as seções do site (executadas só quando usadas)."""
    return SiteContent(
        team=ResearchMember.objects.all(),
        sponsors=Sponsor.objects.all(),
        fields=fields_with_papers(),
        modules=ThematicModule.objects.all(),
        technologies=ScreeningTechnology.objects.all(),
        screening_parameters=ScreeningParameter.objects.all(),
        screening_references=ScreeningReference.objects.all(),
        milestones=RegulatoryMilestone.objects.all(),
        demands=demands_with_responses(),
        legal=active_legal_instrument(),
    )
