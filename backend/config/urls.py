from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Administração PCED"
admin.site.site_title = "PCED"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("portal.urls")),
]
