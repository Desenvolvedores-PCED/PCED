"""Interface (porta) do modelo de linguagem e os objetos que ela troca com o serviço."""

from abc import ABC, abstractmethod
from collections.abc import Iterator
from dataclasses import dataclass


@dataclass(frozen=True)
class LLMRequest:
    """O que o assistente pede ao modelo."""

    model: str
    system: str
    messages: list[dict]  # [{"role": "user"|"assistant", "content": "..."}], começa com "user"
    max_tokens: int
    effort: str = "low"


@dataclass(frozen=True)
class LLMResult:
    """Resumo da resposta, disponível depois que o streaming termina."""

    model: str
    stop_reason: str  # "end_turn", "max_tokens", "refusal"...
    input_tokens: int
    output_tokens: int

    @property
    def refused(self) -> bool:
        return self.stop_reason == "refusal"


class LLMUnavailable(Exception):
    """
    O modelo não pôde responder.

    Attributes:
        reason: motivo técnico, registrado no admin (ex.: "creditos_esgotados").
        user_reason: motivo exibido ao visitante: "sem_chave" ou "indisponivel".
        unexpected: True para falhas não previstas (registradas com o traceback completo).
    """

    def __init__(self, reason: str, user_reason: str = "indisponivel", unexpected: bool = False):
        super().__init__(reason)
        self.reason = reason
        self.user_reason = user_reason
        self.unexpected = unexpected


class LLMStream(ABC):
    """
    Resposta em streaming: iterar devolve os pedaços de texto conforme chegam.

    Depois de consumido por completo, `result` traz o motivo de parada e os tokens.
    A iteração levanta `LLMUnavailable` se o modelo falhar (antes ou no meio da resposta).
    """

    result: LLMResult | None = None

    @abstractmethod
    def __iter__(self) -> Iterator[str]: ...


class LLMClient(ABC):
    """Interface de um provedor de modelo de linguagem."""

    @property
    @abstractmethod
    def configured(self) -> bool:
        """Se há credencial configurada (o chat mostra o modo demonstração quando não há)."""

    @abstractmethod
    def stream(self, request: LLMRequest) -> LLMStream:
        """Inicia uma resposta em streaming."""
