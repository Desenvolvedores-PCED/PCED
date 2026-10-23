"""
Verificação anti-robô (CAPTCHA) com interface substituível.

Padrão "Ports & Adapters" (inversão de dependência): quem precisa verificar um CAPTCHA
conhece só a interface `CaptchaVerifier`. A implementação concreta — Cloudflare
Turnstile hoje, outra amanhã, ou uma que sempre aprova nos testes — é escolhida em um
único lugar (`get_captcha_verifier`).
"""

import json
import logging
import urllib.parse
import urllib.request
from abc import ABC, abstractmethod

from django.conf import settings

logger = logging.getLogger("security")

TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


class CaptchaError(Exception):
    """A verificação falhou; `status` é o código HTTP a devolver (403 recusado, 503 indisponível)."""

    def __init__(self, message: str, status: int = 403):
        super().__init__(message)
        self.message = message
        self.status = status


class CaptchaVerifier(ABC):
    """Interface: confirma se o token enviado pelo navegador prova que é uma pessoa."""

    @property
    @abstractmethod
    def enabled(self) -> bool:
        """Se o CAPTCHA está ativo (o front-end só mostra o desafio quando estiver)."""

    @abstractmethod
    def verify(self, token: str, remote_ip: str) -> None:
        """
        Valida o token.

        Raises:
            CaptchaError: token ausente, inválido ou serviço indisponível.
        """


class DisabledCaptchaVerifier(CaptchaVerifier):
    """Implementação usada quando nenhum CAPTCHA está configurado: aprova tudo."""

    @property
    def enabled(self) -> bool:
        return False

    def verify(self, token: str, remote_ip: str) -> None:
        return None


class TurnstileVerifier(CaptchaVerifier):
    """Cloudflare Turnstile: o servidor confirma o token na API da Cloudflare."""

    def __init__(self, secret_key: str, timeout: float = 5.0):
        self._secret_key = secret_key
        self._timeout = timeout

    @property
    def enabled(self) -> bool:
        return True

    def verify(self, token: str, remote_ip: str) -> None:
        if not token:
            raise CaptchaError("Confirme que você não é um robô para continuar.")
        data = urllib.parse.urlencode(
            {"secret": self._secret_key, "response": token, "remoteip": remote_ip}
        ).encode()
        try:
            # URL fixa e HTTPS (não vem do usuário), por isso o aviso S310 não se aplica
            with urllib.request.urlopen(TURNSTILE_VERIFY_URL, data=data, timeout=self._timeout) as resp:  # noqa: S310
                result = json.loads(resp.read().decode())
        except Exception as exc:
            logger.warning("Falha ao consultar o Turnstile: %s", exc)
            raise CaptchaError("Não foi possível verificar o CAPTCHA. Tente novamente.", status=503) from exc
        if not result.get("success"):
            logger.info("CAPTCHA recusado")
            raise CaptchaError("A verificação anti-robô falhou. Tente novamente.")


def get_captcha_verifier() -> CaptchaVerifier:
    """Escolhe a implementação conforme a configuração (fábrica / composition root)."""
    secret = settings.ASSISTANT["TURNSTILE_SECRET_KEY"]
    return TurnstileVerifier(secret) if secret else DisabledCaptchaVerifier()
