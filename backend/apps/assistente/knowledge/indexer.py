"""
Indexação: recria os trechos e o índice de busca a partir das fontes.

A reconstrução é completa (apaga e recria tudo numa transação). Com algumas centenas de
trechos isso leva frações de segundo e evita toda a complexidade de atualizar trechos
um a um.
"""

import contextlib
import threading
from collections.abc import Iterable, Iterator

from django.contrib.postgres.search import SearchVector
from django.db import transaction

from ..models import AssistantCachedAnswer, KnowledgeChunk
from .sources import DEFAULT_SOURCES, ChunkSource

# Configuração de busca em português sem acentos, criada na migração portal 0002
SEARCH_CONFIG = "pt_unaccent"

# Contador por thread: cargas em massa suspendem a reindexação automática
_state = threading.local()


@contextlib.contextmanager
def suspend_indexing() -> Iterator[None]:
    """Evita reindexar a cada save durante cargas em massa (pode ser aninhado)."""
    _state.suspended = getattr(_state, "suspended", 0) + 1
    try:
        yield
    finally:
        _state.suspended -= 1


def indexing_suspended() -> bool:
    return getattr(_state, "suspended", 0) > 0


class KnowledgeIndexer:
    """
    Reconstrói a base de conhecimento.

    Args:
        sources: fontes de trechos (padrão: todas as do site e os documentos). Injetar
            outras fontes facilita testes e futuras extensões.
    """

    def __init__(self, sources: Iterable[ChunkSource] = DEFAULT_SOURCES):
        self.sources = tuple(sources)

    @transaction.atomic
    def rebuild(self) -> int:
        """Recria todos os trechos e o índice de busca. Devolve quantos trechos foram gerados."""
        chunks = [chunk for source in self.sources for chunk in source.chunks()]
        KnowledgeChunk.objects.all().delete()
        KnowledgeChunk.objects.bulk_create(KnowledgeChunk(**c.as_model_kwargs()) for c in chunks)
        # Título com peso A (vale mais na relevância) e conteúdo com peso B
        KnowledgeChunk.objects.update(
            search_vector=SearchVector("title", weight="A", config=SEARCH_CONFIG)
            + SearchVector("content", weight="B", config=SEARCH_CONFIG)
        )
        # O conteúdo mudou: respostas guardadas podem ter ficado desatualizadas
        AssistantCachedAnswer.objects.all().delete()
        return len(chunks)
