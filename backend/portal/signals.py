"""
Mantém a base de conhecimento da IA em dia: qualquer alteração de conteúdo no
admin reindexa os trechos uma única vez, ao fim da transação.
"""

import threading

from django.db import transaction
from django.db.models.signals import post_delete, post_save

from . import models
from .knowledge import indexing_suspended, rebuild_knowledge_base

CONTENT_MODELS = (
    models.Field,
    models.AcademicPaper,
    models.ThematicModule,
    models.RegulatoryMilestone,
    models.ScreeningTechnology,
    models.CollaborationDemand,
    models.DemandResponse,
    models.ResearchMember,
    models.Sponsor,
    models.LegalInstrument,
    models.LegalArticle,
    models.KnowledgeDocument,
)

_state = threading.local()


def _run_rebuild():
    _state.scheduled = False
    rebuild_knowledge_base()


def schedule_rebuild(sender=None, **kwargs):
    if kwargs.get("raw") or indexing_suspended():
        return
    # Um save com inlines (ex.: campo + trabalhos) dispara vários sinais: reindexa só uma vez
    if getattr(_state, "scheduled", False):
        return
    _state.scheduled = True
    transaction.on_commit(_run_rebuild)


def connect_signals():
    for model in CONTENT_MODELS:
        post_save.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-save-{model.__name__}")
        post_delete.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-delete-{model.__name__}")
