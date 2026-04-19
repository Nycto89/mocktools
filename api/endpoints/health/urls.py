from django.urls import path

from api.endpoints.health import views

urlpatterns = [
    path("health/", views.health_view, name="health"),
    path("whoami/", views.whoami_view, name="whoami"),
]
