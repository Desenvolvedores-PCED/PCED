"""
Implementação falsa do `LLMClient`, para testes (sem rede e sem custo).

Exemplo:
    llm = FakeLLMClient(parts=["Olá ", "mundo"])
    service = AssistantService(llm=llm, ...)
    llm.requests  # pedidos recebidos, para conferir o que foi enviado ao modelo
"""

from collections.abc import Iterator

from .base import LLMClient, LLMRequest, LLMResult, LLMStream, LLMUnavailable


class _FakeStream(LLMStream):
    def __init__(self, client: "FakeLLMClient", request: LLMRequest):
        self._client = client
        self._request = request

    def __iter__(self) -> Iterator[str]:
        client = self._client
        if client.error is not None and not client.parts:
            raise client.error
        yield from client.parts
        if client.error is not None:  # falha no meio da resposta
            raise client.error
        self.result = LLMResult(
            model=self._request.model,
            stop_reason=client.stop_reason,
            input_tokens=client.input_tokens,
            output_tokens=client.output_tokens,
        )


class FakeLLMClient(LLMClient):
    """Responde com pedaços fixos ou simula uma falha (`error`)."""

    def __init__(
        self,
        parts: list[str] | None = None,
        stop_reason: str = "end_turn",
        error: LLMUnavailable | None = None,
        input_tokens: int = 1000,
        output_tokens: int = 200,
        configured: bool = True,
    ):
        self.parts = parts if parts is not None else ["Resposta ", "simulada [1]."]
        self.stop_reason = stop_reason
        self.error = error
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens
        self._configured = configured
        self.requests: list[LLMRequest] = []

    @property
    def configured(self) -> bool:
        return self._configured

    def stream(self, request: LLMRequest) -> LLMStream:
        self.requests.append(request)
        return _FakeStream(self, request)
