from django.urls import path
from . import views

app_name = "soc_admin"

urlpatterns = [
    path("", views.index, name="index"),
    path("users/", views.users_view, name="users"),
    path("users/<str:user_id>/toggle/", views.toggle_user_view, name="toggle_user"),
    path("logs/", views.logs_view, name="logs"),
]
