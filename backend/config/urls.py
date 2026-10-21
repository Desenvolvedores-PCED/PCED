from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView

admin.site.site_header = "Administração PCED"
admin.site.site_title = "PCED"

urlpatterns = [
    # O Django só serve a API e o admin; a raiz leva ao site (front-end)
    path("", RedirectView.as_view(url=settings.FRONTEND_URL, permanent=False), name="home"),
    path("admin/", admin.site.urls),
    path("api/", include("portal.urls")),
]

if settings.DEBUG:
    # Arquivos enviados no admin (documentos da base de conhecimento)
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
