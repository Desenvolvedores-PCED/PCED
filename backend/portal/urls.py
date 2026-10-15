from django.urls import path

from . import views

app_name = "portal"

urlpatterns = [
    path("health/", views.health, name="health"),
    path("pced-data/", views.pced_data, name="pced-data"),
    path("rv-access/", views.rv_access, name="rv-access"),
    path("demands/<slug:slug>/interest/", views.demand_interest, name="demand-interest"),
]
