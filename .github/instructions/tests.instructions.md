---
applyTo: "tests/**,conftest.py,pyproject.toml"
---

# Tests — pytest-django Conventions

## Location

Tests mirror the source layout under `tests/`:

```
tests/
  conftest.py                     ← shared fixtures
  tools/
    <category>/
      test_<slug>.py              ← one file per tool
  api/
    <domain>/
      test_<endpoint>.py
```

Do NOT put tests inside `tools/*/tests.py` or `apps/*/tests.py`.

## Shared fixtures (`tests/conftest.py`)

```python
@pytest.fixture
def auth_client(client, django_user_model):
    user = django_user_model.objects.create_user(username="tester", password="testpass")
    client.force_login(user)
    return client

@pytest.fixture
def post_tool(auth_client):
    def _post(slug, payload):
        return auth_client.post(
            f"/tools/{slug}/",
            data=json.dumps(payload),
            content_type="application/json",
        )
    return _post
```

## Tool test skeleton

```python
# tests/tools/<category>/test_<slug>.py
import json
import pytest


@pytest.mark.django_db
def test_<slug>_happy_path(post_tool):
    res = post_tool("<slug>", {"input": "test value"})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "result" in data
    assert <expected condition on data["result"]>


def test_<slug>_requires_auth(client):
    res = client.post(
        "/tools/<slug>/",
        data=json.dumps({"input": "test"}),
        content_type="application/json",
    )
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_<slug>_get_returns_405(auth_client):
    res = auth_client.get("/tools/<slug>/")
    assert res.status_code == 405


@pytest.mark.django_db
def test_<slug>_missing_required_field(post_tool):
    res = post_tool("<slug>", {})   # omit required fields
    assert res.status_code == 400
    data = json.loads(res.content)
    assert "error" in data
```

**Baseline: always write these 4 tests per tool.** Add more for edge cases specific to the tool logic.

## Rules

- Use `@pytest.mark.django_db` on any test that creates users, reads `ActivityLog`, or otherwise accesses the DB
- `test_*_requires_auth` uses the plain `client` fixture (anonymous) — does NOT need `@pytest.mark.django_db` unless the route itself hits the DB before the auth check
- Use `@pytest.mark.django_db` on `test_*_get_returns_405` if using `auth_client` (the fixture creates a DB user)
- Mock with `unittest.mock.patch` or pytest's `monkeypatch` — do NOT install `pytest-mock`
- No `TestCase` classes — plain functions + fixtures only

## pyproject.toml

```toml
[tool.pytest.ini_options]
DJANGO_SETTINGS_MODULE = "mocktools.settings"
python_files = ["test_*.py"]
addopts = "-ra --strict-markers"
```

## Checklist — new test file

- [ ] File at `tests/<app>/<category>/test_<slug>.py` (not inside any app directory)
- [ ] Imports at top: `import json`, `import pytest`
- [ ] `@pytest.mark.django_db` on DB-touching tests
- [ ] happy path test
- [ ] auth-required test (anonymous client → 302/403)
- [ ] method-guard test (GET → 405)
- [ ] missing-required-field test (400 + "error" key) — if tool has required fields
- [ ] Uses `post_tool` fixture, not raw `auth_client.post(...)` duplication
