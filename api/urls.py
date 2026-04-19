from django.urls import include, path

urlpatterns = [
    path("", include("api.endpoints.health.urls")),
]
