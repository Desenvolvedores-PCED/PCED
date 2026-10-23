"""
Base de conhecimento do assistente (a parte "R" do RAG).

O conteúdo do site e os documentos enviados pelo admin viram trechos (KnowledgeChunk)
com um índice de busca textual em português (configuração pt_unaccent, criada na
migração portal 0002). A busca roda no PostgreSQL, sem custo de API.
"""

from .indexer import KnowledgeIndexer, indexing_suspended, suspend_indexing
from .search import KnowledgeSearch
from .text import split_text

__all__ = ["KnowledgeIndexer", "KnowledgeSearch", "indexing_suspended", "split_text", "suspend_indexing"]
