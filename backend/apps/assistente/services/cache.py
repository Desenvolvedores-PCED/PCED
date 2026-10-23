"""
Cache de respostas: pergunta repetida (sem histórico) é respondida sem chamar a IA.

As perguntas são comparadas depois de normalizadas (minúsculas, sem acentos e sem
pontuação), então "Qual o BSW de Quiambina?" e "qual o bsw de quiambina" são a mesma.
O cache é apagado sempre que a base de conhecimento muda (ver KnowledgeIndexer).
"""

import datetime
import hashlib
import re
import unicodedata

from django.utils import timezone

from ..models import AssistantCachedAnswer


def normalize_question(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return re.sub(r"[^\w]+", " ", text).strip()


class AnswerCache:
    """
    Respostas guardadas por `days` dias (0 desliga o cache).

    A chave é o hash da pergunta normalizada: tamanho fixo e sem o texto em claro no índice.
    """

    def __init__(self, days: int):
        self.days = days

    @property
    def enabled(self) -> bool:
        return self.days > 0

    @staticmethod
    def key(question: str) -> str:
        return hashlib.sha256(normalize_question(question).encode()).hexdigest()

    def get(self, question: str) -> AssistantCachedAnswer | None:
        """Resposta ainda válida para a pergunta; conta mais um uso quando encontra."""
        if not self.enabled:
            return None
        since = timezone.now() - datetime.timedelta(days=self.days)
        cached = AssistantCachedAnswer.objects.filter(chave=self.key(question), criado_em__gte=since).first()
        if cached:
            cached.usos += 1
            cached.save(update_fields=["usos"])
        return cached

    def save(self, question: str, answer: str, sources: list[dict]) -> None:
        if not self.enabled or not answer.strip():
            return
        AssistantCachedAnswer.objects.update_or_create(
            chave=self.key(question),
            defaults={"pergunta": question, "resposta": answer, "fontes": sources, "usos": 0},
        )
