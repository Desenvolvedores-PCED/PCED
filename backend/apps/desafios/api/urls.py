"""Rotas do fórum das empresas, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "desafios"

urlpatterns = [
    path("desafios/painel/", views.panel, name="painel"),
    path("desafios/", views.publications, name="publicacoes"),
    path("desafios/<int:pub_id>/", views.detail, name="publicacao"),
    path("desafios/<int:pub_id>/participar/", views.join, name="participar"),
    path("desafios/<int:pub_id>/resolucao/", views.submit, name="resolucao"),
]
