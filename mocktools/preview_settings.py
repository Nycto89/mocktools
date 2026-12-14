"""Run the design preview with manage.py runserver --settings=mocktools.preview_settings."""
from pathlib import Path
from secrets import token_urlsafe


BASE_DIR = Path(__file__).resolve().parent.parent
# Enables Django's runserver static file handler in this local-only configuration.
DEBUG = True
SECRET_KEY = token_urlsafe(48)
ALLOWED_HOSTS = ["127.0.0.1", "localhost", "[::1]"]
ROOT_URLCONF = "mocktools.preview_urls"

# This process needs only template rendering, static assets and the tool catalog.
# Do not load the application .env, authentication, audit middleware or MongoDB.
INSTALLED_APPS = ["django.contrib.staticfiles"]
MIDDLEWARE = ["django.middleware.clickjacking.XFrameOptionsMiddleware"]
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [BASE_DIR / "templates"],
    # Reuse compiled templates only. Permissions, context and output are per request.
    "OPTIONS": {"loaders": [
        ("django.template.loaders.cached.Loader", ["django.template.loaders.filesystem.Loader"]),
    ]},
}]
STATIC_URL = "/static/"
STATICFILES_DIRS = [BASE_DIR / "static"]
USE_TZ = True
TIME_ZONE = "UTC"
# Only the isolated sample uses these cookie names and in-process data.
CSRF_COOKIE_NAME = "soctools_preview_csrf"
CSRF_COOKIE_SAMESITE = "Strict"
DATA_UPLOAD_MAX_MEMORY_SIZE = 65536
