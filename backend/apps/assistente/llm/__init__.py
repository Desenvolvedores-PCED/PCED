"""
Porta para o modelo de linguagem (padrão Ports & Adapters).

O serviço do assistente conversa só com a interface `LLMClient`. O adaptador real
(`AnthropicLLMClient`) é o único lugar que conhece o SDK da Anthropic; trocar de
provedor ou de conta significa escrever outro adaptador, sem tocar no resto do app.
"""

from .base import LLMClient, LLMRequest, LLMResult, LLMStream, LLMUnavailable
from .factory import get_llm_client

__all__ = ["LLMClient", "LLMRequest", "LLMResult", "LLMStream", "LLMUnavailable", "get_llm_client"]
