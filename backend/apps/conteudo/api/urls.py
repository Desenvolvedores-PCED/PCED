"""Rotas do conteúdo, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "conteudo"

urlpatterns = [
    path("health/", views.health, name="health"),
    path("pced-data/", views.pced_data, name="pced-data"),
]
