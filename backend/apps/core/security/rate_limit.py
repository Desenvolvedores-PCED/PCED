"""
Limitador de requisições (rate limit) por visitante.

Protege rotas públicas contra abuso: spam de cadastros, robôs inflando contadores e
consumo exagerado da IA (que custa dinheiro). Usa o cache do Django, então funciona com
qualquer backend de cache; em produção o cache fica no banco para valer entre processos.

Algoritmo "janela fixa": cada período (minuto, hora, dia) tem um contador próprio por
visitante. É simples, barato e suficiente para esses casos.

Exemplo:
    limiter = RateLimiter("rv_access", RateLimit.parse("5/h"))
    limiter.hit(client_fingerprint(request))   # levanta RateLimitExceeded na 6ª vez
"""

import time
from dataclasses import dataclass

from django.core.cache import cache

_PERIODS = {"s": 1, "m": 60, "h": 3600, "d": 86400}


@dataclass(frozen=True)
class RateLimit:
    """Regra de limite: no máximo `count` requisições a cada `seconds` segundos."""

    count: int
    seconds: int

    @classmethod
    def parse(cls, spec: str) -> "RateLimit":
        """
        Cria a regra a partir de um texto como "5/h" (5 por hora) ou "40/d" (40 por dia).

        Raises:
            ValueError: formato inválido.
        """
        try:
            count, period = spec.strip().split("/")
            return cls(count=int(count), seconds=_PERIODS[period.strip().lower()])
        except (ValueError, KeyError) as exc:
            raise ValueError(
                f"Limite inválido: {spec!r}. Use o formato quantidade/período, ex.: 5/h"
            ) from exc

    def describe(self) -> str:
        """Descrição legível do período ("hora", "dia"...), usada nas mensagens."""
        return {1: "segundo", 60: "minuto", 3600: "hora", 86400: "dia"}.get(self.seconds, f"{self.seconds} s")


class RateLimitExceeded(Exception):
    """O visitante atingiu o limite; `retry_after` diz em quantos segundos pode tentar de novo."""

    def __init__(self, scope: str, retry_after: int, message: str):
        super().__init__(message)
        self.scope = scope
        self.retry_after = retry_after
        self.message = message


class RateLimiter:
    """
    Conta as requisições de cada visitante dentro de um escopo (ex.: "rv_access").

    Args:
        scope: nome do recurso protegido (entra na chave do cache).
        limit: regra de limite.
        message: texto mostrado ao visitante quando o limite é atingido.
    """

    def __init__(self, scope: str, limit: RateLimit, message: str | None = None):
        self.scope = scope
        self.limit = limit
        self.message = message or (
            f"Você atingiu o limite de {limit.count} solicitações por {limit.describe()}. "
            "Tente novamente mais tarde."
        )

    def _window(self) -> tuple[int, int]:
        """Índice da janela atual e quantos segundos faltam para ela acabar."""
        now = int(time.time())
        index = now // self.limit.seconds
        remaining = self.limit.seconds - (now % self.limit.seconds)
        return index, remaining

    def hit(self, key: str) -> None:
        """
        Registra uma requisição do visitante `key`.

        Raises:
            RateLimitExceeded: se esta requisição passar do limite.
        """
        if self.limit.count <= 0:
            return  # limite 0 = sem limite
        index, remaining = self._window()
        cache_key = f"ratelimit:{self.scope}:{key}:{index}"
        # add() só cria se não existir; incr() é atômico na maioria dos backends de cache
        cache.add(cache_key, 0, timeout=remaining + 1)
        try:
            count = cache.incr(cache_key)
        except ValueError:  # a chave expirou entre o add e o incr
            cache.set(cache_key, 1, timeout=remaining + 1)
            count = 1
        if count > self.limit.count:
            raise RateLimitExceeded(self.scope, remaining, self.message)
