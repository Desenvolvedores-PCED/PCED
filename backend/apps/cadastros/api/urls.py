"""Rotas dos cadastros e das contas, montadas em /api/ por config/urls.py."""

from django.urls import path

from . import account_views, views

app_name = "cadastros"

urlpatterns = [
    path("rv-access/", views.rv_access, name="rv-access"),
    path("demands/<slug:slug>/interest/", views.demand_interest, name="demand-interest"),
    # Contas com senha
    path("conta/csrf/", account_views.csrf, name="conta-csrf"),
    path("conta/", account_views.me, name="conta"),
    path("conta/cadastro/", account_views.register, name="conta-cadastro"),
    path("conta/entrar/", account_views.sign_in, name="conta-entrar"),
    path("conta/sair/", account_views.sign_out, name="conta-sair"),
    path("conta/progresso/", account_views.progress, name="conta-progresso"),
    path("conta/perfil/", account_views.profile_update, name="conta-perfil"),
    path("conta/senha/", account_views.password_change, name="conta-senha"),
]
