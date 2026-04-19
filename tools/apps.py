from django.apps import AppConfig


class ToolsConfig(AppConfig):
    default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"
    name = "tools"

    def ready(self):
        import tools.categories  # noqa: F401 — triggers registry autoload
