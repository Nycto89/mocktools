# tests/ — pytest-django Conventions

## Location rules

Tests mirror the source layout. They live here in `tests/`, never inside app directories.

```
tests/
  conftest.py                     ← shared fixtures (already written)
  tools/<category>/test_<slug>.py ← one file per tool
  api/<domain>/test_<endpoint>.py ← one file per endpoint
```

## Shared fixtures (tests/conftest.py)

```python
auth_client          # Django test client logged in as "tester"
post_tool(slug, payload)  # POSTs JSON to /tools/<slug>/, returns response
```

Use `post_tool` for tool tests — don't repeat `auth_client.post(...)` boilerplate.

## Baseline — write these 4 tests per tool

```python
import json
import pytest


@pytest.mark.django_db
def test_<slug>_happy_path(post_tool):
    res = post_tool("<slug>", {<valid payload>})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "<result_key>" in data


def test_<slug>_requires_auth(client):
    import json as _json
    res = client.post("/tools/<slug>/",
                      data=_json.dumps({<payload>}),
                      content_type="application/json")
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_<slug>_get_returns_405(auth_client):
    res = auth_client.get("/tools/<slug>/")
    assert res.status_code == 405


@pytest.mark.django_db
def test_<slug>_missing_required_field(post_tool):
    res = post_tool("<slug>", {})
    assert res.status_code == 400
    data = json.loads(res.content)
    assert "error" in data
```

Add extra tests for each explicit error path in the tool (e.g., invalid regex, bad input type).

## Rules

- `@pytest.mark.django_db` on any test using `post_tool`, `auth_client`, or querying the DB
- `test_*_requires_auth` uses plain `client` (anonymous) — no `django_db` marker needed
- No `TestCase` classes — plain functions + fixtures only
- No `pytest-mock` — use `unittest.mock.patch` or `monkeypatch`

## Running tests

```bash
python -m pytest tests/              # all tests
python -m pytest tests/tools/        # tools only
python -m pytest tests/tools/ioc/    # one category
python -m pytest -v -k "fang"        # by name
```

_Update this file or the appropriate instruction file continuously. Every mistake Claude makes is a learning opportunity._

