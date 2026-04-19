---
mode: agent
model: gpt-4.1
description: "Generate pytest-django tests for a tool or API endpoint"
---

Generate a complete test file for the feature in the referenced file.

## Instructions

1. Read the referenced source file (pass it as `#file:tools/categories/<cat>/<slug>.py` or `#file:apps/api/endpoints/<domain>/views.py`)
2. Identify: slug/URL path, required inputs, response keys, any explicit error paths
3. Output a placement plan:
   ```
   📋 Plan:
   - tests/tools/<cat>/test_<slug>.py | new-file | baseline + edge-case tests
   ```
4. Write the test file

## Test file structure

```python
import json
import pytest


# ----- Happy path ----------------------------------------------------------

@pytest.mark.django_db
def test_<slug>_happy_path(post_tool):
    res = post_tool("<slug>", {<valid payload from the source file>})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "<expected_key>" in data
    # add specific assertions about the result value if predictable


# ----- Auth / method guards ------------------------------------------------

def test_<slug>_requires_auth(client):
    import json as _json
    res = client.post("/tools/<slug>/", data=_json.dumps({<payload>}),
                      content_type="application/json")
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_<slug>_get_returns_405(auth_client):
    res = auth_client.get("/tools/<slug>/")
    assert res.status_code == 405


# ----- Validation / edge cases ---------------------------------------------

@pytest.mark.django_db
def test_<slug>_missing_required_field(post_tool):
    # Omit all required fields
    res = post_tool("<slug>", {})
    assert res.status_code == 400
    data = json.loads(res.content)
    assert "error" in data


# Add one test per explicit error path in the source file
# (e.g., invalid regex, empty charset, malformed JSON)
```

## Rules

- Use `@pytest.mark.django_db` on any test using `post_tool`, `auth_client`, or asserting on `ActivityLog`
- `test_*_requires_auth` uses the plain `client` fixture — no DB marker needed unless the route hits DB before the auth check
- Do NOT use `TestCase` classes — plain functions only
- Do NOT add `pytest-mock` imports — use `unittest.mock.patch` if mocking is needed

## Checklist

- [ ] File at correct path (`tests/tools/<cat>/` not inside any app)
- [ ] Imports at top: `import json`, `import pytest`
- [ ] happy path, auth, method guard, missing-field tests present
- [ ] One additional test per explicit error path found in source
- [ ] All `@pytest.mark.django_db` markers on DB-touching tests
