"""
Fluxo de uma pergunta ao assistente.

1. pergunta repetida (sem histórico)? devolve a resposta do cache, sem custo;
2. busca os trechos mais relevantes na base de conhecimento (PostgreSQL);
3. respeita o teto de orçamento da aplicação;
4. envia pergunta + trechos numerados ao modelo e repassa a resposta em streaming,
   com as fontes citadas;
5. se a IA não puder responder (sem chave, créditos esgotados, instabilidade), entra o
   "modo degradado": o visitante recebe os trechos da base com links.

Os limites por visitante e o CAPTCHA são conferidos ANTES (na view), para que um erro
desses volte como JSON com o status HTTP certo, e não no meio do streaming.
"""

import logging
from collections.abc import Iterator
from dataclasses import dataclass

from django.conf import settings

from ..knowledge import KnowledgeSearch
from ..llm import LLMClient, LLMRequest, LLMUnavailable, get_llm_client
from ..models import AssistantUsage
from . import prompts
from .cache import AnswerCache
from .events import StreamEvent
from .request import AssistantQuestion
from .usage import BudgetGuard, UsageLedger

logger = logging.getLogger(__name__)
Status = AssistantUsage.Status


@dataclass
class AssistantService:
    """
    Orquestra a resposta a partir de serviços menores (composição).

    Cada dependência é recebida pronta, então os testes trocam qualquer uma delas (ex.:
    `FakeLLMClient` no lugar da Anthropic) sem precisar de mocks globais.
    """

    llm: LLMClient
    search: KnowledgeSearch
    cache: AnswerCache
    ledger: UsageLedger
    budget: BudgetGuard
    model: str
    max_tokens: int
    effort: str
    top_k: int

    @classmethod
    def from_settings(cls, llm: LLMClient | None = None) -> "AssistantService":
        """Monta o serviço com a configuração do settings.ASSISTANT."""
        config = settings.ASSISTANT
        ledger = UsageLedger()
        return cls(
            llm=llm or get_llm_client(),
            search=KnowledgeSearch(),
            cache=AnswerCache(days=config["CACHE_DAYS"]),
            ledger=ledger,
            budget=BudgetGuard.from_settings(config, ledger),
            model=config["MODEL"],
            max_tokens=config["MAX_TOKENS"],
            effort=config["EFFORT"],
            top_k=config["TOP_K"],
        )

    # ------------------------------------------------------------------ fluxo principal

    def answer(self, question: AssistantQuestion, client_key: str) -> Iterator[str]:
        """Gerador dos eventos SSE (já codificados) da resposta."""
        for event in self._events(question, client_key):
            yield event.encode()

    def _events(self, question: AssistantQuestion, client_key: str) -> Iterator[StreamEvent]:
        if not question.history:
            cached = self.cache.get(question.text)
            if cached:
                self.ledger.record(client_key, Status.CACHE)
                yield StreamEvent.sources(cached.fontes)
                yield StreamEvent.delta(cached.resposta)
                yield StreamEvent("done", {"cached": True})
                return

        # Em perguntas de continuação, a pergunta anterior ajuda a achar o assunto
        chunks = self.search.search(
            f"{question.text} {question.previous_user_message}".strip(), limit=self.top_k
        )
        sources = prompts.source_cards(chunks)
        yield StreamEvent.sources(sources)

        if self.budget.exceeded():
            yield self._degraded(client_key, "orcamento", "orcamento", bool(sources))
            return

        request = LLMRequest(
            model=self.model,
            system=prompts.SYSTEM_PROMPT,
            messages=prompts.build_messages(question.text, question.history, chunks),
            max_tokens=self.max_tokens,
            effort=self.effort,
        )
        parts: list[str] = []
        try:
            stream = self.llm.stream(request)
            for text in stream:
                parts.append(text)
                yield StreamEvent.delta(text)
        except LLMUnavailable as exc:
            yield self._on_failure(exc, client_key, bool(sources), interrupted=bool(parts))
            return

        result = stream.result
        if result.refused:
            self.ledger.record(
                client_key, Status.REFUSED, result.model, "recusa", result.input_tokens, result.output_tokens
            )
            yield StreamEvent.message("refusal", prompts.REFUSAL_MESSAGE)
            return

        self.ledger.record(client_key, Status.OK, result.model, "", result.input_tokens, result.output_tokens)
        if not question.history and result.stop_reason == "end_turn":
            self.cache.save(question.text, "".join(parts), sources)
        yield StreamEvent("done", {"stop_reason": result.stop_reason})

    # ------------------------------------------------------------------ falhas

    def _on_failure(
        self, exc: LLMUnavailable, client_key: str, has_sources: bool, interrupted: bool
    ) -> StreamEvent:
        if exc.unexpected:
            logger.error("Erro inesperado no assistente de IA", exc_info=exc.__cause__ or exc)
        else:
            logger.warning("Assistente de IA indisponível (%s): %s", exc.reason, exc.__cause__)

        if interrupted:
            # Parte da resposta já foi exibida: não dá para trocar pelo modo degradado
            self.ledger.record(client_key, Status.DEGRADED, reason=exc.reason)
            return StreamEvent.message("error", prompts.INTERRUPTED_MESSAGE)
        return self._degraded(client_key, exc.user_reason, exc.reason, has_sources)

    def _degraded(self, client_key: str, user_reason: str, reason: str, has_sources: bool) -> StreamEvent:
        self.ledger.record(client_key, Status.DEGRADED, reason=reason)
        return StreamEvent.message("degraded", prompts.degraded_message(user_reason, has_sources))
