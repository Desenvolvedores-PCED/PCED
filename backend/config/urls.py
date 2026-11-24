"""
Rotas do projeto.

O Django serve só a API (/api/...) e o admin; o site em si é o front-end (Next.js).
O endereço do admin vem de ADMIN_URL: fora do endereço padrão, robôs que varrem a
internet atrás de "/admin/" não o encontram (uma camada extra, não a única proteção).
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from django.views.generic import RedirectView

from apps.core.indicators import indicators_view

admin.site.site_header = "Administração PCED"
admin.site.site_title = "PCED"


def saude(_request):
    """Resposta mínima, sem banco: serve para o monitor externo manter o serviço acordado."""
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("api/saude/", saude, name="saude"),
    # A raiz leva ao site (front-end)
    path("", RedirectView.as_view(url=settings.FRONTEND_URL, permanent=False), name="home"),
    # Antes de admin.site.urls: a página fica dentro do endereço do admin, com o mesmo login (2FA)
    path(
        f"{settings.ADMIN_URL}indicadores/",
        admin.site.admin_view(indicators_view),
        name="admin-indicadores",
    ),
    path(settings.ADMIN_URL, admin.site.urls),
    path("api/", include("apps.conteudo.api.urls")),
    path("api/", include("apps.cadastros.api.urls")),
    path("api/", include("apps.assistente.api.urls")),
    path("api/", include("apps.geoagent.api.urls")),
    path("api/", include("apps.forum.api.urls")),
    path("api/", include("apps.desafios.api.urls")),
    path("api/", include("apps.anp.api.urls")),
]

if settings.DEBUG:
    # Arquivos enviados no admin (documentos da base de conhecimento), só em desenvolvimento
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
