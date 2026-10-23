"""
Eventos enviados ao navegador durante a resposta (Server-Sent Events).

Formato de cada evento: `data: {"type": "...", ...}` seguido de uma linha em branco.
Tipos usados pelo chat do front-end:
    sources   fontes encontradas na base (sempre o primeiro evento)
    delta     um pedaço do texto da resposta
    done      fim da resposta (com `cached: true` quando veio do cache)
    degraded  IA indisponível: mensagem + as fontes já enviadas
    refusal   o modelo recusou a pergunta
    error     a resposta foi interrompida no meio
"""

import json
from dataclasses import dataclass, field


@dataclass(frozen=True)
class StreamEvent:
    type: str
    data: dict = field(default_factory=dict)

    def encode(self) -> str:
        """Texto do evento no formato SSE."""
        return f"data: {json.dumps({'type': self.type, **self.data}, ensure_ascii=False)}\n\n"

    @classmethod
    def sources(cls, sources: list[dict]) -> "StreamEvent":
        return cls("sources", {"sources": sources})

    @classmethod
    def delta(cls, text: str) -> "StreamEvent":
        return cls("delta", {"text": text})

    @classmethod
    def message(cls, kind: str, message: str) -> "StreamEvent":
        """Evento só com mensagem: degraded, refusal ou error."""
        return cls(kind, {"message": message})
