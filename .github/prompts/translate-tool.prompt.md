---
mode: agent
model: gpt-4.1
description: "Translate the Laravel code in temp.php into a new Django tool"
---

You are translating a PHP/Laravel feature into a Django SOC tool. The source code is in `#file:temp.php`.

## Step 1 — Read and understand the source

Read `#file:temp.php`. Identify:
1. What the feature does (one sentence)
2. Inputs (form fields, POST params) and their types
3. Outputs (what the response contains)
4. Whether the Laravel code reads/writes the database (`Model::create`, `->save()`, migrations)

**If the source implies persistent DB state → STOP.** Write:
> This feature requires a Django model and migration. Use `/translate-model` (Sonnet 4.6) for the schema design, then return to this prompt.

## Step 2 — Output a placement plan

```
📋 Plan:
- tools/categories/<cat>/<slug>.py | new-file | @register_tool + tool logic
- tests/tools/<cat>/test_<slug>.py | new-file | 4 baseline pytest-django tests
```

Choose the correct `<category>` from: `ioc`, `email`, `file`, `network`, `phishing`, `creds`, `regex`, `misc`.

## Step 3 — Write the tool file

Create `tools/categories/<cat>/<slug>.py` following this exact structure:

```python
# stdlib imports
# blank line
# Django imports (only if needed)
# blank line
# local imports
from tools.forms import FormField, FormSchema   # if using generic modal
from tools.registry import register_tool


@register_tool(
    slug="<slug>",
    category="<cat>",
    title="<Human-readable title>",
    description="<One sentence for the dashboard card.>",
    form_schema=FormSchema(          # omit and use modal_template= instead for complex UI
        fields=[
            FormField(widget="<widget>", name="<name>", label="<Label>",
                      placeholder="…", required=<True/False>),
        ],
        submit_label="Run",
        result_widget="<text|textarea|html>",
        result_key="<key>",
    ),
)
def <slug>(request, payload):
    <input> = payload.get("<name>", "")
    # ... translated logic ...
    return {"<key>": result}
```

**DO NOT add:** `@login_required`, `@require_POST`, `@csrf_protect`, or `log_action(...)` — the registry handles all of these.

**DO NOT return:** `JsonResponse(...)` for success — return a plain `dict`.
Return `JsonResponse({"error": "…"}, status=400)` ONLY for validation errors the registry cannot catch.

**Imports must come first** — no constants or function definitions above the import block.

## Step 4 — Write the test file

Create `tests/tools/<cat>/test_<slug>.py`:

```python
import json
import pytest


@pytest.mark.django_db
def test_<slug>_happy_path(post_tool):
    res = post_tool("<slug>", {<valid payload>})
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "<key>" in data


def test_<slug>_requires_auth(client):
    import json as _json
    res = client.post("/tools/<slug>/", data=_json.dumps({<payload>}),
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
```

## Final self-audit checklist

Before finishing, confirm every item:

- [ ] File at `tools/categories/<cat>/<slug>.py`
- [ ] Imports are at the top (nothing above them)
- [ ] `@register_tool(slug=..., category=..., title=..., description=...)`
- [ ] Function signature: `def <slug>(request, payload):`
- [ ] Returns a `dict`, not `JsonResponse` (except explicit error responses)
- [ ] No `@login_required`, `@require_POST`, `@csrf_protect`, or `log_action` in the file
- [ ] Test file at `tests/tools/<cat>/test_<slug>.py`
- [ ] Tests use `post_tool` fixture
- [ ] No edits to `urls.py`, `views.py`, `dashboard/index.html`, or any shared file
