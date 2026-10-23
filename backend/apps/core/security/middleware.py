"""
Middleware de cabeçalhos de segurança.

O SecurityMiddleware do Django já cuida de HSTS, nosniff, Referrer-Policy e COOP. Este
middleware acrescenta o que ele não cobre:

- Content-Security-Policy (CSP): lista de onde a página pode carregar scripts, estilos,
  imagens e conexões. Mesmo que um invasor consiga injetar HTML, o navegador recusa
  scripts de fora da lista — é a principal defesa em profundidade contra XSS.
  Respostas JSON da API recebem a política mais restrita possível (nada carrega).
- Permissions-Policy: desliga recursos do navegador que o site não usa (câmera,
  microfone, localização...), reduzindo o que um script malicioso poderia acessar.
"""

from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse


class SecurityHeadersMiddleware:
    """Adiciona CSP e Permissions-Policy a toda resposta (sem sobrescrever se já existir)."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]):
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        response = self.get_response(request)
        content_type = response.get("Content-Type", "")
        is_html = content_type.startswith("text/html")
        policy = settings.CSP_HTML if is_html else settings.CSP_API
        response.headers.setdefault("Content-Security-Policy", policy)
        response.headers.setdefault("Permissions-Policy", settings.PERMISSIONS_POLICY)
        return response
