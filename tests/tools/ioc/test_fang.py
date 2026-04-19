import json

import pytest


@pytest.mark.django_db
def test_fang_defang_happy_path(post_tool):
    res = post_tool("fang", {"text": "https://evil.com/path", "mode": "defang"})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "result" in data
    assert "hxxps" in data["result"]
    assert "[.]" in data["result"]


@pytest.mark.django_db
def test_fang_refang_happy_path(post_tool):
    res = post_tool("fang", {"text": "hxxps://evil[.]com/path", "mode": "fang"})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "result" in data
    assert "https://evil.com" in data["result"]


@pytest.mark.django_db
def test_fang_empty_text_returns_empty_result(post_tool):
    res = post_tool("fang", {"text": "", "mode": "defang"})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert data["result"] == ""


def test_fang_requires_auth(client):
    import json as _json
    res = client.post(
        "/tools/fang/",
        data=_json.dumps({"text": "https://example.com", "mode": "defang"}),
        content_type="application/json",
    )
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_fang_get_returns_405(auth_client):
    res = auth_client.get("/tools/fang/")
    assert res.status_code == 405
