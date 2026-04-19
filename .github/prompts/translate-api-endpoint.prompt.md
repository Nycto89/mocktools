---
mode: agent
model: gpt-4.1
description: "Translate the Laravel route/controller in temp.php into a plain Django JSON endpoint"
---

You are translating a PHP/Laravel API route into a Django endpoint under `apps/api/`. The source is in `#file:temp.php`.

## Step 1 — Read the source

Read `#file:temp.php`. Identify:
1. HTTP verb + URL path
2. Request inputs (body params, query params)
3. Response shape (keys and types)
4. Whether it reads/writes the DB

**If DB schema is needed → STOP.** Write:
> This endpoint requires a Django model. Use `/translate-model` (Sonnet 4.6) first.

## Step 2 — Placement plan

```
📋 Plan:
- apps/api/endpoints/<domain>/views.py | append | new endpoint view
- apps/api/endpoints/<domain>/urls.py  | append | new path(...)
- apps/api/urls.py                     | append (only if new domain) | include domain urls
- tests/api/<domain>/test_<endpoint>.py | new-file | baseline tests
```

Choose `<domain>` to match the feature's subject area (e.g., `ioc`, `tools`, `reports`).

## Step 3 — Write the view

Append to `apps/api/endpoints/<domain>/views.py`:

```python
# ---- <EndpointName> -------------------------------------------------------

@login_required
@require_POST
@csrf_exempt   # use @csrf_protect for browser callers
def <endpoint_name>(request):
    data, err = _parse_json(request)
    if err:
        return err

    <input> = data.get("<field>", "")
    if not <input>:
        return JsonResponse({"error": "<field> is required."}, status=400)

    # ... translated logic ...

    log_action(request, "api_call", tool_name="<domain>.<endpoint_name>",
               detail=str(<input>)[:80])
    return JsonResponse({"result": result})
```

**Imports must come first.** If `_parse_json` is not yet in the file, add it after the import block.

## Step 4 — Write the test

```python
# tests/api/<domain>/test_<endpoint>.py
import json
import pytest


@pytest.mark.django_db
def test_<endpoint>_happy_path(auth_client):
    res = auth_client.post(
        "/api/<domain>/<url-path>/",
        data=json.dumps({<valid payload>}),
        content_type="application/json",
    )
    assert res.status_code == 200
    data = json.loads(res.content)
    assert "result" in data


def test_<endpoint>_requires_auth(client):
    res = client.post("/api/<domain>/<url-path>/",
                      data=json.dumps({}), content_type="application/json")
    assert res.status_code in (302, 403)


@pytest.mark.django_db
def test_<endpoint>_get_returns_405(auth_client):
    res = auth_client.get("/api/<domain>/<url-path>/")
    assert res.status_code == 405
```

## Checklist

- [ ] Placement plan emitted before any code
- [ ] Imports at top of views.py (nothing above them)
- [ ] `@login_required` + `@require_POST` + CSRF decorator
- [ ] `_parse_json` used for POST body
- [ ] `log_action` called on success
- [ ] URL added to domain `urls.py`
- [ ] Domain included in `apps/api/urls.py` (if new domain)
- [ ] Test file created
- [ ] No DRF, no Ninja imports
