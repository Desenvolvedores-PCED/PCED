"""Rotas dos cadastros, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import views

app_name = "cadastros"

urlpatterns = [
    path("rv-access/", views.rv_access, name="rv-access"),
    path("demands/<slug:slug>/interest/", views.demand_interest, name="demand-interest"),
]
