---
mode: ask
model: gpt-4.1
description: "Audit a file for import order, tool-recipe compliance, and test conventions"
---

Audit the referenced file (pass it as `#file:<path>`) for convention violations. Check every applicable rule below and output a report.

## Import order check (all .py files)

- [ ] First non-comment statement is an import
- [ ] Order: stdlib → blank line → third-party/Django → blank line → local
- [ ] No constants, class definitions, or function bodies above the import block

## Tool file check (`tools/categories/**/*.py`)

- [ ] File has exactly one `@register_tool(...)` decorator
- [ ] `@register_tool` has `slug`, `category`, `title`, `description`
- [ ] `@register_tool` has either `form_schema=...` or `modal_template=...` (not both, not neither)
- [ ] Function signature is `def <name>(request, payload):`
- [ ] Function returns a `dict` on the happy path (not `JsonResponse`)
- [ ] No `@login_required`, `@require_POST`, `@csrf_protect` in this file
- [ ] No `log_action(...)` call in this file
- [ ] No `from tools.views_base import ...` — only `from tools.registry import register_tool`

## API endpoint check (`apps/api/endpoints/**/*.py`)

- [ ] Every view function has `@login_required` + `@require_POST` + a CSRF decorator
- [ ] `_parse_json(request)` used for all POST body parsing
- [ ] `log_action(...)` called on the success path
- [ ] Returns `JsonResponse({"error": "…"}, status=4xx)` for errors (not ad-hoc dicts)
- [ ] No DRF or Ninja imports

## Test file check (`tests/**/*.py`)

- [ ] File is under `tests/`, not inside any app directory
- [ ] Uses `post_tool` or `auth_client` fixtures (not raw `client.post(...)` duplication)
- [ ] `@pytest.mark.django_db` on every test that uses `post_tool`, `auth_client`, or queries the DB
- [ ] `test_*_requires_auth` uses plain `client` fixture (anonymous)
- [ ] No `TestCase` classes
- [ ] No `from pytest_mock import mocker` or `import pytest_mock`

## Template check (`templates/**/*.html`)

- [ ] Uses `var(--soc-accent)`, `var(--soc-border)`, etc. — no hardcoded hex/rgb colors
- [ ] `{% extends "base.html" %}` present (unless it's a partial/include)
- [ ] `{% load static %}` present if `{% static %}` is used
- [ ] `.btn-soc-primary` used for action buttons (not `btn-primary`)
- [ ] Any `|safe` or `mark_safe` usage flagged (potential XSS — escalate to `/review-security`)

---

## Report format

For each finding:
```
❌ FAIL [rule]: <what's wrong> at line <N>
   Fix: <one-line fix>
```

If no issues:
```
✅ PASS — no convention violations found
```

Keep the report tight. List only actual findings, not every passing check.
