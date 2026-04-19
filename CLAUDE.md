# CLAUDE.md

You are helping Chris build a Security Operations Center internal tooling website. The site serves analysts, QA, and management with common SOC tasks. Extensive logging and metrics are required throughout.

SOAR roadmap of record: `docs/SOAR_ROADMAP.md`. Check it before proposing new architectural directions. When a phase is completed or a significant architectural decision is made, update the **Phase Status** table and Mermaid diagram in that file to reflect the current state.

Merge plan (local → work production repo): `docs/MERGE_PLAN.md`. This local copy carries Phase 0 changes that have not yet been merged into the production repo. If the work production repo has diverged (e.g., has `apps/api/` instead of `api/`, or additional INSTALLED_APPS), follow the conflict guidance in that file rather than assuming the local layout matches production.

## Rules

- Write in plain, clear language
- Ask clarifying questions before making assumptions
- When unsure, say so
- **Before writing or modifying any code**, output a short placement plan listing each file, the action (new-file / append / insert-after-X), and one line describing the change. Then write the code.
- **Imports first** — the first non-comment statement in every `.py` file must be an import. Order: stdlib → (blank) → Django/third-party → (blank) → local. Never place constants, class definitions, or function bodies above the import block.

## Commands

```bash
# Run development server (activate venv first)
python manage.py runserver

# Apply migrations
python manage.py migrate

# Create new app migrations
python manage.py makemigrations <app>

# Create superuser
python manage.py createsuperuser

# Django shell
python manage.py shell

# Run tests
python -m pytest tests/

# Run tests for one app
python -m pytest tests/tools/
```

## Project layout

```
tools/
  registry.py        ← @register_tool decorator, TOOL_REGISTRY, to_urlpatterns()
  forms.py           ← FormField, FormSchema dataclasses
  views_base.py      ← make_tool_view (decorator stack + auto-logging wrapper)
  categories/        ← one .py file per tool — this is where tool logic lives
    ioc/fang.py
    creds/password.py
    regex/regex_tester.py
api/                 ← plain Django JsonResponse API endpoints (not DRF, not Ninja)
  endpoints/<domain>/views.py
  endpoints/<domain>/urls.py
core/
  utils.py           ← log_action(request, action_type, tool_name, detail)
  models.py          ← ActivityLog
  middleware.py      ← ActivityLogMiddleware
templates/
  base.html          ← blocks: title, extra_head, content, extra_js
  dashboard/
    index.html       ← iterates registry.grouped() + registry.all_tools()
    _tool_card.html  ← generic card (metadata-driven)
    _tool_modal.html ← generic modal (form_schema-driven or custom modal_template)
    _form_field.html ← renders one FormField
    tools/<slug>_modal.html ← custom modal for non-standard UI
static/dashboard/
  tools.js           ← runTool(slug, body), runToolGeneric, copyText, escHtml
tests/
  conftest.py        ← auth_client, post_tool(slug, payload) fixtures
  tools/<category>/test_<slug>.py
mocktools/
  settings.py        ← INSTALLED_APPS, MIGRATION_MODULES, DEFAULT_AUTO_FIELD
  urls.py            ← /tools/, /dashboard/, /accounts/, /admin-panel/, /admin/
  apps.py            ← MongoDB AppConfig overrides for built-in Django apps
mongo_migrations/    ← pre-built migrations for admin/auth/contenttypes/core ONLY
```

## Which app does a change belong to?

| Change | Where |
|--------|-------|
| User-facing modal tool on the dashboard | `tools/categories/<cat>/<slug>.py` |
| Programmatic JSON endpoint for scripts/integrations | `api/endpoints/<domain>/views.py` |
| Cross-app utility or logging | `core/utils.py` |
| New persistent model | whichever app owns the domain — ask if unclear |
| Custom modal UI | `templates/dashboard/tools/<slug>_modal.html` |

## Architecture

### Tool registry

Tools are **stateless JSON endpoints** registered via `@register_tool(...)`. The decorator:
- Applies `@login_required` → `@require_POST` → `@csrf_protect` automatically
- Parses the JSON body and validates required fields from `form_schema`
- Calls `log_action(...)` automatically after the function returns
- Registers the URL at `/tools/<slug>/`
- Makes the tool appear on the dashboard (card + generic modal driven by `form_schema`, or custom `modal_template`)

**Adding a tool = one new file + one test file. Nothing else.**
See `tools/CLAUDE.md` for the full recipe.

### MongoDB

- Every new `AppConfig` MUST set `default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"`
- `mongo_migrations/` is for built-in Django apps only — new apps use normal `migrations/`
- Avoid: `select_for_update()`, savepoint transactions, SQL-style multi-table joins
- ObjectId PKs serialize as `str` in JSON

### API layer

`api/` uses plain Django `JsonResponse` — no DRF, no Ninja. Same decorator stack as tools. Endpoints organized by domain under `api/endpoints/<domain>/`.

### Frontend

Bootstrap 5 + CSS vars: `--soc-accent`, `--soc-border`, `--soc-text`, `--soc-text-muted`, `--soc-input-bg`. Buttons use `.btn-soc-primary`.

### Tests

pytest + pytest-django. Tests live in `tests/`, never inside app directories.
See `tests/CLAUDE.md` for conventions.

## MUST NOT

- MUST NOT add `@login_required`, `@require_POST`, `@csrf_protect`, or `log_action(...)` inside tool functions — the registry handles all of these
- MUST NOT return `JsonResponse(...)` from a tool function for success — return a plain `dict`
- MUST NOT edit `tools/urls.py`, `tools/views.py`, or `templates/dashboard/index.html` when adding a tool
- MUST NOT use DRF (`rest_framework`) anywhere
- MUST NOT put tests inside app directories (`tools/tests.py`, etc.)
- MUST NOT add to `mongo_migrations/` — only the pre-built built-in migrations live there
