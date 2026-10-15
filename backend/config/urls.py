from django.conf import settings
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
