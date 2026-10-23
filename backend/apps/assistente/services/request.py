"""Validação da pergunta enviada pelo chat."""

from dataclasses import dataclass, field

from apps.core.http import ApiError

MAX_HISTORY_MESSAGE_CHARS = 4000  # cada mensagem antiga da conversa é cortada neste tamanho


@dataclass(frozen=True)
class AssistantQuestion:
    """
    Pergunta já validada (value object): o resto do app pode confiar nos dados.

    Attributes:
        text: a pergunta, sem espaços nas pontas.
        history: mensagens anteriores da conversa, sempre começando por "user".
        captcha: token do CAPTCHA (vazio quando não há CAPTCHA).
    """

    text: str
    history: list[dict] = field(default_factory=list)
    captcha: str = ""

    @classmethod
    def from_payload(cls, payload: dict, max_chars: int, max_history_turns: int) -> "AssistantQuestion":
        """
        Cria a pergunta a partir do JSON do navegador.

        O histórico vem do navegador, então é tratado como dado não confiável: só papéis
        conhecidos, só texto, tamanho limitado e no máximo as últimas `max_history_turns`
        trocas (o histórico inteiro custaria tokens sem necessidade).

        Raises:
            ApiError: pergunta vazia, longa demais ou histórico inválido.
        """
        text = payload.get("pergunta")
        if not isinstance(text, str) or not text.strip():
            raise ApiError("Escreva uma pergunta.")
        text = text.strip()
        if len(text) > max_chars:
            raise ApiError(f"A pergunta pode ter no máximo {max_chars} caracteres.")

        raw_history = payload.get("historico") or []
        if not isinstance(raw_history, list):
            raise ApiError("Histórico inválido.")

        history = []
        for turn in raw_history[-max_history_turns * 2 :]:
            if not isinstance(turn, dict):
                continue
            role, content = turn.get("role"), turn.get("content")
            if role in ("user", "assistant") and isinstance(content, str) and content.strip():
                history.append({"role": role, "content": content.strip()[:MAX_HISTORY_MESSAGE_CHARS]})
        # A conversa enviada ao modelo precisa começar com uma mensagem do usuário
        while history and history[0]["role"] != "user":
            history.pop(0)

        captcha = payload.get("captcha")
        return cls(text=text, history=history, captcha=captcha if isinstance(captcha, str) else "")

    @property
    def previous_user_message(self) -> str:
        """Última pergunta anterior, útil para perguntas de continuação ("e a profundidade?")."""
        return next((t["content"] for t in reversed(self.history) if t["role"] == "user"), "")
