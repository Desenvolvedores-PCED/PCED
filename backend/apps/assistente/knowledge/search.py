"""Busca textual na base de conhecimento (PostgreSQL full-text search)."""

import re

from django.contrib.postgres.search import SearchQuery, SearchRank

from ..models import KnowledgeChunk
from .indexer import SEARCH_CONFIG

# Palavras com 2 letras ou mais (inclui letras acentuadas)
TERM_RE = re.compile(r"[\wÀ-ÿ]{2,}", re.UNICODE)
MAX_TERMS = 20  # limita o custo da consulta em perguntas muito longas


class KnowledgeSearch:
    """
    Encontra os trechos mais relevantes para uma pergunta.

    Cada termo vira uma consulta, combinadas com OU (uma pergunta em linguagem natural
    raramente contém todas as palavras de um trecho). A pontuação soma a relevância de
    cada termo, então ganham os trechos que casam mais termos diferentes; termos no
    título valem mais (peso A).
    """

    def search(self, text: str, limit: int = 6) -> list[KnowledgeChunk]:
        terms = list(dict.fromkeys(t.lower() for t in TERM_RE.findall(text or "")))[:MAX_TERMS]
        if not terms:
            return []

        # search_type="plain": o termo é tratado como texto, nunca como sintaxe de consulta
        queries = [SearchQuery(term, config=SEARCH_CONFIG, search_type="plain") for term in terms]
        any_term = queries[0]
        rank = SearchRank("search_vector", queries[0])
        for query in queries[1:]:
            any_term |= query
            rank = rank + SearchRank("search_vector", query)

        return list(
            KnowledgeChunk.objects.filter(search_vector=any_term)
            .annotate(rank=rank)
            .order_by("-rank", "pk")[:limit]
        )

    def has_knowledge(self) -> bool:
        return KnowledgeChunk.objects.exists()
