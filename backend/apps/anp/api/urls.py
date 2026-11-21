"""Rotas das camadas da ANP, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "anp"

urlpatterns = [
    path("anp/info/", views.feature_info, name="info"),
    path("anp/busca/", views.search, name="busca"),
    path("anp/campos/", views.basin_fields, name="campos"),
]
