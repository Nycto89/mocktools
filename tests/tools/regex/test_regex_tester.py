import json

import pytest


@pytest.mark.django_db
def test_regex_happy_path(post_tool):
    res = post_tool("regex", {"pattern": r"\d+", "text": "abc 123 def 456", "flags": ""})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert data["match_count"] == 2
    assert "<mark" in data["highlighted"]


@pytest.mark.django_db
def test_regex_no_matches(post_tool):
    res = post_tool("regex", {"pattern": r"\d+", "text": "no numbers here", "flags": ""})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert data["match_count"] == 0


@pytest.mark.django_db
def test_regex_invalid_pattern(post_tool):
    res = post_tool("regex", {"pattern": "[invalid", "text": "test", "flags": ""})
    assert res.status_code == 400
    data = json.loads(res.content)
    assert "error" in data


@pytest.mark.django_db
def test_regex_empty_pattern(post_tool):
    res = post_tool("regex", {"pattern": "", "text": "test", "flags": ""})
    assert res.status_code == 400
    data = json.loads(res.content)
    assert "error" in data


def test_regex_requires_auth(client):
    import json as _json
    res = client.post(
        "/tools/regex/",
        data=_json.dumps({"pattern": r"\d+", "text": "123", "flags": ""}),
        content_type="application/json",
    )
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_regex_get_returns_405(auth_client):
    res = auth_client.get("/tools/regex/")
    assert res.status_code == 405
