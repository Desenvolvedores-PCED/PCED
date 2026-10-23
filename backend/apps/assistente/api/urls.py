"""Rotas do assistente, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "assistente"

urlpatterns = [
    path("assistente/", views.assistant_ask, name="ask"),
    path("assistente/config/", views.assistant_config, name="config"),
]
