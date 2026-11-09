"""
CSRF que entende o proxy do próprio site.

O navegador fala só com o site (Next.js), que repassa /api ao Django. Num POST, a origem
(Origin) é o endereço do site, mas o Django recebe o pedido no próprio endereço — por isso a
checagem padrão de origem recusaria o login. O Next informa o endereço original em
X-Forwarded-Host; quando a origem do navegador é exatamente esse endereço, o pedido é do
próprio site e a origem é aceita.

Continua seguro contra CSRF: um site malicioso faria o navegador mandar Origin com o
endereço DELE, diferente do X-Forwarded-Host que o Next preenche; e ele não consegue forjar
esse cabeçalho num pedido entre origens sem passar pelo CORS. O token CSRF continua exigido.
"""

from urllib.parse import urlsplit

from django.middleware.csrf import CsrfViewMiddleware


class SiteProxyCsrfMiddleware(CsrfViewMiddleware):
    def _origin_verified(self, request) -> bool:
        if super()._origin_verified(request):
            return True
        if not request.path.startswith("/api/"):
            return False
        origin = request.META.get("HTTP_ORIGIN", "")
        forwarded = request.META.get("HTTP_X_FORWARDED_HOST", "").split(",")[0].strip()
        if not origin or not forwarded:
            return False
        parts = urlsplit(origin)
        return parts.scheme in ("http", "https") and parts.netloc.lower() == forwarded.lower()
