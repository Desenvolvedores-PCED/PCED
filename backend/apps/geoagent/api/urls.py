"""Rotas do Agente Geológico, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "geoagent"

urlpatterns = [
    path("geoagent/", views.metadata, name="metadata"),
    path("geoagent/analise/", views.analysis, name="analysis"),
    path("geoagent/validacao/<slug:scenario>/", views.validation, name="validation"),
]
