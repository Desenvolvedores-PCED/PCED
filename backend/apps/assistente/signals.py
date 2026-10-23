"""
Reações automáticas a mudanças no banco (padrão Observer, com os sinais do Django):

- qualquer alteração de conteúdo no admin reindexa a base da IA uma única vez, ao fim
  da transação;
- arquivos de documentos apagados ou substituídos saem do disco. O Django não faz isso
  sozinho, e um documento que a equipe mandou apagar não pode continuar guardado.
"""

from django.apps import apps
from django.db import transaction
from django.db.models.signals import post_delete, post_save, pre_save

from .knowledge import KnowledgeIndexer, indexing_suspended
from .models import KnowledgeDocument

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


def _delete_file_on_commit(file_field) -> None:
    """Apaga o arquivo do disco só depois que a transação for confirmada (se ela for
    desfeita, o registro volta a existir e o arquivo precisa continuar lá)."""
    if not file_field:
        return
    storage, name = file_field.storage, file_field.name

    def remove() -> None:
        if storage.exists(name):
            storage.delete(name)

    transaction.on_commit(remove)


def delete_document_file(sender, instance: KnowledgeDocument, **kwargs) -> None:
    """Documento apagado: remove o arquivo enviado."""
    _delete_file_on_commit(instance.arquivo)


def delete_replaced_document_file(sender, instance: KnowledgeDocument, **kwargs) -> None:
    """Arquivo trocado (ou removido) na edição: remove o arquivo antigo."""
    if kwargs.get("raw") or not instance.pk:
        return
    old = KnowledgeDocument.objects.filter(pk=instance.pk).values_list("arquivo", flat=True).first()
    if old and old != instance.arquivo.name:
        _delete_file_on_commit(KnowledgeDocument(arquivo=old).arquivo)


def connect_signals() -> None:
    for label in CONTENT_MODELS:
        model = apps.get_model(label)
        post_save.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-save-{label}")
        post_delete.connect(schedule_rebuild, sender=model, dispatch_uid=f"kb-delete-{label}")
    post_delete.connect(delete_document_file, sender=KnowledgeDocument, dispatch_uid="doc-file-delete")
    pre_save.connect(delete_replaced_document_file, sender=KnowledgeDocument, dispatch_uid="doc-file-replace")
