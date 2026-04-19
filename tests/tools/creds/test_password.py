import json

import pytest


@pytest.mark.django_db
def test_password_happy_path(post_tool):
    res = post_tool("password", {"length": 24, "upper": True, "digits": True, "symbols": True})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "password" in data
    assert len(data["password"]) == 24


@pytest.mark.django_db
def test_password_length_clamped(post_tool):
    res = post_tool("password", {"length": 200, "upper": True, "digits": True, "symbols": False})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert len(data["password"]) == 128


@pytest.mark.django_db
def test_password_min_length(post_tool):
    res = post_tool("password", {"length": 1, "upper": False, "digits": False, "symbols": False})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert len(data["password"]) >= 8


def test_password_requires_auth(client):
    import json as _json
    res = client.post(
        "/tools/password/",
        data=_json.dumps({"length": 24}),
        content_type="application/json",
    )
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_password_get_returns_405(auth_client):
    res = auth_client.get("/tools/password/")
    assert res.status_code == 405
