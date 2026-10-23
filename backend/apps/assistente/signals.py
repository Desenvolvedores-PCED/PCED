"""
Mantém a base de conhecimento da IA em dia: qualquer alteração de conteúdo no admin
reindexa os trechos uma única vez, ao fim da transação (padrão Observer, com os sinais
do Django).
"""

from django.apps import apps
from django.db import transaction
from django.db.models.signals import post_delete, post_save

from .knowledge import KnowledgeIndexer, indexing_suspended

# Modelos cujo conteúdo entra na base (app_label.ModelName)
CONTENT_MODELS = (
    "conteudo.Field",
    "conteudo.AcademicPaper",
    "conteudo.ThematicModule",
    "conteudo.RegulatoryMilestone",
    "conteudo.ScreeningTechnology",
    "conteudo.CollaborationDemand",
    "conteudo.DemandResponse",
    "conteudo.ResearchMember",
    "conteudo.Sponsor",
    "conteudo.LegalInstrument",
    "conteudo.LegalArticle",
    "assistente.KnowledgeDocument",
)


class _RebuildTask:
    """Reindexação agendada; `done` marca que ela já rodou."""

    def __init__(self):
        self.done = False

    def __call__(self) -> None:
        self.done = True
        KnowledgeIndexer().rebuild()


def _already_scheduled() -> bool:
    """
    Se a transação atual já tem uma reindexação agendada e ainda não executada.

    Consulta a própria fila de `on_commit` da conexão: se a transação for desfeita, a fila
    é descartada junto, e não sobra nenhuma marcação "agendado" que bloqueie as próximas.
    """
    connection = transaction.get_connection()
    return any(isinstance(entry[1], _RebuildTask) and not entry[1].done for entry in connection.run_on_commit)


def schedule_rebuild(sender=None, **kwargs) -> None:
    """Agenda uma reindexação para quando a transação atual for confirmada."""
    if kwargs.get("raw") or indexing_suspended():
        return  # carga de fixtures ou carga em massa: quem carrega reindexa no fim
    # Um save com inlines (ex.: campo + trabalhos) dispara vários sinais: reindexa só uma vez
    if not _already_scheduled():
        transaction.on_commit(_RebuildTask())


def connect_signals() -> None:
    for label in CONTENT_MODELS:
        model = apps.get_model(label)
        post_save.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-save-{label}")
        post_delete.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-delete-{label}")
