"""Escolha da implementação do modelo de linguagem (composition root)."""

from functools import cache

from .anthropic_client import AnthropicLLMClient
from .base import LLMClient


@cache
def get_llm_client() -> LLMClient:
    """
    Cliente compartilhado pelo processo (reaproveita as conexões HTTP do SDK).

    Para outro provedor, basta devolver aqui outro adaptador de `LLMClient`.
    """
    return AnthropicLLMClient()
