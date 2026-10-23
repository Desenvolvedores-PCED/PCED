"""
Identificação do visitante para limites de uso e bloqueio de força bruta.

O problema: atrás de um proxy reverso (nginx, balanceador), todas as conexões chegam
"vindas" do proxy. O IP real vem no cabeçalho X-Forwarded-For — mas qualquer pessoa
pode inventar esse cabeçalho. Por isso só confiamos nele quando há proxies nossos na
frente (TRUSTED_PROXY_COUNT) e lemos exatamente a posição que o nosso proxy escreveu:
o atacante pode adicionar endereços falsos no começo da lista, nunca no fim.

Privacidade (LGPD): para os limites usamos um hash do IP com a SECRET_KEY, então o
banco nunca guarda o endereço de ninguém.
"""

import hashlib
import hmac

from django.conf import settings
from django.http import HttpRequest


def get_client_ip(request: HttpRequest) -> str:
    """
    Endereço IP do visitante, considerando os proxies confiáveis configurados.

    Com TRUSTED_PROXY_COUNT = N, o IP do cliente é o N-ésimo endereço contando do fim
    do X-Forwarded-For (cada proxy acrescenta o endereço de quem falou com ele).
    Também é usado pelo django-axes (AXES_CLIENT_IP_CALLABLE).
    """
    proxies = settings.TRUSTED_PROXY_COUNT
    if proxies > 0:
        forwarded = [
            ip.strip() for ip in request.META.get("HTTP_X_FORWARDED_FOR", "").split(",") if ip.strip()
        ]
        if len(forwarded) >= proxies:
            return forwarded[-proxies]
    return request.META.get("REMOTE_ADDR", "")


def client_fingerprint(request: HttpRequest) -> str:
    """
    Identificador estável e anônimo do visitante (32 caracteres hexadecimais).

    É um HMAC do IP com a SECRET_KEY: o mesmo visitante gera sempre o mesmo valor, mas
    não dá para voltar ao IP a partir dele.
    """
    ip = get_client_ip(request)
    digest = hmac.new(settings.SECRET_KEY.encode(), ip.encode(), hashlib.sha256).hexdigest()
    return digest[:32]
