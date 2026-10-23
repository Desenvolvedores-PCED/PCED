"""Limites de uso do assistente por visitante (a IA custa dinheiro a cada pergunta)."""

import datetime

from django.utils import timezone

from apps.core.security.rate_limit import RateLimit, RateLimiter, RateLimitExceeded

from ..models import AssistantUsage


class AssistantRateLimits:
    """
    Dois limites por visitante:

    - por minuto, no cache (barra rajadas de perguntas, ex.: robôs);
    - por dia, contando as perguntas registradas no banco (vale entre reinícios do
      servidor e entre processos).

    Args:
        per_minute: perguntas por minuto (0 = sem limite).
        per_day: perguntas por dia (0 = sem limite).
    """

    def __init__(self, per_minute: int, per_day: int):
        self.minute_limiter = RateLimiter(
            "assistant_minute",
            RateLimit(count=per_minute, seconds=60),
            message="Muitas perguntas seguidas. Aguarde um minuto e tente de novo.",
        )
        self.per_day = per_day

    @classmethod
    def from_settings(cls, config: dict) -> "AssistantRateLimits":
        return cls(per_minute=config["RATE_PER_MINUTE"], per_day=config["RATE_PER_DAY"])

    def check(self, client_key: str) -> None:
        """
        Confere os dois limites para o visitante `client_key` (identificador anônimo).

        Raises:
            RateLimitExceeded: um dos limites foi atingido.
        """
        self._check_daily(client_key)
        self.minute_limiter.hit(client_key)

    def _check_daily(self, client_key: str) -> None:
        if self.per_day <= 0:
            return
        now = timezone.localtime()
        start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
        today = AssistantUsage.objects.filter(cliente=client_key, criado_em__gte=start_of_day).count()
        if today >= self.per_day:
            seconds_to_midnight = int((start_of_day + datetime.timedelta(days=1) - now).total_seconds())
            raise RateLimitExceeded(
                "assistant_day",
                retry_after=max(seconds_to_midnight, 1),
                message="Você atingiu o limite de perguntas de hoje. Volte amanhã!",
            )
