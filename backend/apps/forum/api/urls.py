"""Rotas dos fóruns, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "forum"

urlpatterns = [
    path("forum/topicos/", views.topics, name="topicos"),
    path("forum/topicos/<int:topic_id>/", views.topic_detail, name="topico"),
    path("forum/topicos/<int:topic_id>/respostas/", views.replies, name="respostas"),
]
