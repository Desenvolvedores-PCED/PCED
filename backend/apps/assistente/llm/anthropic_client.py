"""
Adaptador da Anthropic (Claude) para a interface `LLMClient`.

A chave vem da variável de ambiente ANTHROPIC_API_KEY (nunca do código nem do
repositório); o SDK a lê sozinho. Trocar a conta da IA é só trocar a variável.
"""

from __future__ import annotations

import os
from collections.abc import Iterator
from typing import TYPE_CHECKING

from .base import LLMClient, LLMRequest, LLMResult, LLMStream, LLMUnavailable

if TYPE_CHECKING:
    import anthropic

# O SDK da Anthropic é importado só quando o assistente é usado (o import leva alguns
# segundos e atrasaria a inicialização do servidor depois que o Render "acorda").

# Modelos que aceitam o "fallback" do servidor: se o modelo recusar por política de
# segurança, a própria API tenta de novo com o modelo recomendado
FALLBACK_MODELS = frozenset({"claude-opus-5-5", "claude-sonnet-5-5", "claude-opus-5", "claude-fable-5-1"})
FALLBACK_BETA = "server-side-fallback-2026-07-01"


def classify_error(exc: Exception) -> LLMUnavailable:
    """Traduz um erro do SDK num motivo interno e num motivo para o visitante."""
    if isinstance(exc, TypeError) and "authentication" in str(exc).lower():
        return LLMUnavailable("sem_chave", "sem_chave")
    import anthropic

    if isinstance(exc, anthropic.AuthenticationError | anthropic.PermissionDeniedError):
        return LLMUnavailable("chave_invalida")
    if isinstance(exc, anthropic.BadRequestError) and "credit balance" in str(exc).lower():
        return LLMUnavailable("creditos_esgotados")
    if isinstance(exc, anthropic.RateLimitError):
        return LLMUnavailable("limite_da_api")
    if isinstance(exc, anthropic.APIStatusError):
        return LLMUnavailable(f"erro_api_{exc.status_code}")
    if isinstance(exc, anthropic.APIConnectionError):
        return LLMUnavailable("conexao")
    return LLMUnavailable("erro_inesperado", unexpected=True)


class _AnthropicStream(LLMStream):
    """Streaming de uma resposta do Claude."""

    def __init__(self, sdk: anthropic.Anthropic, params: dict):
        self._sdk = sdk
        self._params = params

    def __iter__(self) -> Iterator[str]:
        try:
            with self._sdk.beta.messages.stream(**self._params) as stream:
                yield from stream.text_stream
                final = stream.get_final_message()
        except Exception as exc:  # qualquer falha do provedor vira LLMUnavailable
            raise classify_error(exc) from exc

        usage = final.usage
        # Tokens de cache também contam como entrada para a estimativa de custo
        input_tokens = (
            (usage.input_tokens or 0)
            + (getattr(usage, "cache_creation_input_tokens", 0) or 0)
            + (getattr(usage, "cache_read_input_tokens", 0) or 0)
        )
        self.result = LLMResult(
            model=final.model or self._params["model"],
            stop_reason=final.stop_reason or "",
            input_tokens=input_tokens,
            output_tokens=usage.output_tokens or 0,
        )


class AnthropicLLMClient(LLMClient):
    """
    Cliente do Claude.

    Args:
        sdk: cliente do SDK já criado (injetado nos testes); por padrão cria um com
            timeout de 60 s e 2 novas tentativas automáticas.
    """

    def __init__(self, sdk: anthropic.Anthropic | None = None):
        self._sdk = sdk

    @property
    def sdk(self) -> anthropic.Anthropic:
        # Criado só no primeiro uso: sem chave, o site continua no ar (modo degradado)
        if self._sdk is None:
            import anthropic

            self._sdk = anthropic.Anthropic(timeout=60.0, max_retries=2)
        return self._sdk

    @property
    def configured(self) -> bool:
        return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))

    def build_params(self, request: LLMRequest) -> dict:
        """Parâmetros da chamada à API (separado para facilitar os testes)."""
        params = {
            "model": request.model,
            "max_tokens": request.max_tokens,
            "system": request.system,
            "messages": request.messages,
            "output_config": {"effort": request.effort},
        }
        if request.model in FALLBACK_MODELS:
            params["betas"] = [FALLBACK_BETA]
            params["fallbacks"] = "default"
        return params

    def stream(self, request: LLMRequest) -> LLMStream:
        try:
            sdk = self.sdk
        except Exception as exc:  # ex.: SDK sem credencial ao ser criado
            raise classify_error(exc) from exc
        return _AnthropicStream(sdk, self.build_params(request))
