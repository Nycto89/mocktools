# SOC Site — Copilot Instructions

## Stack
- Python 3.12 · Django 6.0.3 · MongoDB via `django-mongodb-backend` · Bootstrap 5 · pytest + pytest-django
- Dev: Windows 11 / VS Code · Prod: RHEL8

## Project layout
```
tools/
  registry.py          ← TOOL_REGISTRY, @register_tool decorator
  forms.py             ← FormField, FormSchema dataclasses
  views_base.py        ← make_tool_view, decorator stack, auto-log wrapper
  categories/          ← one .py file per tool
    ioc/fang.py
    creds/password.py
    regex/regex_tester.py
    ...
api/                   ← plain Django JsonResponse API endpoints
  endpoints/<domain>/views.py
  endpoints/<domain>/urls.py
core/
  utils.py             ← log_action(request, action_type, tool_name, detail)
  models.py            ← ActivityLog
templates/
  base.html            ← blocks: title, extra_head, content, extra_js
  dashboard/
    index.html         ← iterates registry.grouped() and registry.all_tools()
    _tool_card.html    ← generic card (metadata-driven)
    _tool_modal.html   ← generic modal (form_schema-driven, or custom modal_template)
    _form_field.html   ← renders one FormField by widget type
    tools/<slug>_modal.html  ← custom modal for non-standard UI
static/dashboard/
  tools.js             ← runTool(slug, body), runToolGeneric(slug, resultKey), copyText, escHtml
tests/
  conftest.py          ← auth_client fixture, post_tool(slug, payload) fixture
  tools/<category>/test_<slug>.py
mocktools/
  settings.py          ← INSTALLED_APPS, MIGRATION_MODULES, DEFAULT_AUTO_FIELD
  apps.py              ← MongoDB AppConfig overrides for built-in apps
mongo_migrations/      ← pre-built migrations for admin/auth/contenttypes/core ONLY
```

---

## SOAR Roadmap

The SOAR build-order roadmap lives at `docs/SOAR_ROADMAP.md`. Read it before proposing new architectural directions. When a phase is completed or a significant architectural decision is made, update the **Phase Status** table and Mermaid diagram in that file — change `⬜ Pending` to `✅ Complete` for the finished phase and add the green `fill:#2d6a2d` style to its node in the diagram.

## Merge context

This repo has two versions in flight:

- **Local (this copy):** carries Phase 0 changes — `api/` app, `core/auth.py`, `docs/`, `requirements.txt`, doc fixes.
- **Work production repo:** near-production, likely has more apps, different INSTALLED_APPS order, possibly an `apps/api/` directory.

Before making structural changes (new apps, settings edits, URL changes), check `docs/MERGE_PLAN.md` to understand what is local-only vs. already in production. If the production layout differs from what this file describes (e.g., `apps/api/` still exists), follow the conflict guidance in `docs/MERGE_PLAN.md` rather than assuming local == production.

---

## RULE 1 — State placement before writing code

Before writing or modifying any code, output a plan block:
```
📋 Plan:
- tools/categories/ioc/new_tool.py | new-file | tool function + @register_tool
- tests/tools/ioc/test_new_tool.py | new-file | pytest tests
```
Then write the code. No exceptions.

---

## RULE 2 — File layout contract

The FIRST non-comment statement in every `.py` file MUST be an import.

Import order:
1. stdlib (json, re, os, …)
2. blank line
3. Django / third-party
4. blank line
5. local (`from tools.registry import …`, `from core.utils import …`)

**NEVER** place constants, class definitions, or function bodies above the import block.
**NEVER** append new code at the top of an existing file — always append below the last block of the same type.

---

## RULE 3 — Which app does my change belong to?

| Change | Where |
|--------|-------|
| User-facing modal tool on the dashboard | `tools/categories/<cat>/<slug>.py` |
| Programmatic JSON endpoint for scripts/integrations | `api/endpoints/<domain>/views.py` |
| Cross-app utility or logging helper | `core/utils.py` or `core/models.py` |
| New persistent model | whichever app owns the domain — if unclear, **STOP and ask** |
| Blade template → Django modal | `templates/dashboard/tools/<slug>_modal.html` |

---

## RULE 4 — MongoDB constraints (summary)

- Every new `AppConfig` MUST set `default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"`
- New app migrations go in the app's own `migrations/` directory (normal Django)
- `mongo_migrations/` is for built-in apps ONLY — do not add to it
- AVOID: `select_for_update()`, savepoint transactions, SQL-style multi-table joins
- ObjectId PKs serialize as `str` in API responses

Full detail in `.github/instructions/mongodb.instructions.md`.

---

## MUST NOT

- MUST NOT add code above imports in any `.py` file
- MUST NOT add `@login_required`, `@require_POST`, `@csrf_protect`, or `log_action(...)` inside tool functions — the registry wrapper handles all of these automatically
- MUST NOT return `JsonResponse(...)` from a tool function — return a plain `dict` instead (use `JsonResponse` only for explicit error cases like invalid regex or empty charset)
- MUST NOT edit `tools/urls.py`, `tools/views.py`, or `templates/dashboard/index.html` when adding a new tool
- MUST NOT create per-tool templates unless `modal_template=` is set in `@register_tool`
- MUST NOT install DRF (`rest_framework`) — the API uses plain Django `JsonResponse`
- MUST NOT write tests inside `tools/*/tests.py` — tests live in `tests/tools/<cat>/`
- MUST NOT re-scaffold apps already in `INSTALLED_APPS`

---

## Escalation guidance

Recommend **Sonnet 4.6** (via `/translate-model` or `/review-security`) when:
- The Laravel source has `Model::create`, migrations, or Eloquent relationships → DB schema design needed
- A tool handles file uploads, runs subprocesses, fetches external URLs, or processes user-controlled regex → security review needed
- A change spans more than 3 files or involves cross-app refactoring → higher reasoning needed
