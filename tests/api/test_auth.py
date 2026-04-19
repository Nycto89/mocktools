import json

import pytest
from django.http import JsonResponse
from django.test import RequestFactory, override_settings

from core.auth import token_or_login, token_required

TEST_TOKEN = "test-secret-token-abc123"


@pytest.mark.django_db
def test_health_no_auth(client):
    res = client.get("/api/health/")
    assert res.status_code == 200
    assert json.loads(res.content) == {"status": "ok"}


@pytest.mark.django_db
def test_whoami_no_token(client):
    res = client.get("/api/whoami/")
    assert res.status_code == 401


@pytest.mark.django_db
@override_settings(MOCKTOOLS_API_TOKEN=TEST_TOKEN)
def test_whoami_wrong_token(client):
    res = client.get("/api/whoami/", HTTP_AUTHORIZATION="Bearer wrongtoken")
    assert res.status_code == 401


@pytest.mark.django_db
@override_settings(MOCKTOOLS_API_TOKEN=TEST_TOKEN)
def test_whoami_correct_token(client):
    res = client.get("/api/whoami/", HTTP_AUTHORIZATION=f"Bearer {TEST_TOKEN}")
    assert res.status_code == 200
    data = json.loads(res.content)
    assert data["authenticated"] is True
    assert data["method"] == "bearer"


@pytest.mark.django_db
@override_settings(MOCKTOOLS_API_TOKEN=TEST_TOKEN)
def test_token_or_login_accepts_session(django_user_model):
    @token_or_login
    def _view(request):
        return JsonResponse({"ok": True})

    factory = RequestFactory()
    req = factory.get("/test/")
    req.user = django_user_model.objects.create_user(username="u", password="p")
    res = _view(req)
    assert res.status_code == 200
    assert json.loads(res.content) == {"ok": True}


@pytest.mark.django_db
@override_settings(MOCKTOOLS_API_TOKEN=TEST_TOKEN)
def test_token_or_login_rejects_unauthenticated():
    from django.contrib.auth.models import AnonymousUser

    @token_or_login
    def _view(request):
        return JsonResponse({"ok": True})

    factory = RequestFactory()
    req = factory.get("/test/")
    req.user = AnonymousUser()
    res = _view(req)
    assert res.status_code == 401
