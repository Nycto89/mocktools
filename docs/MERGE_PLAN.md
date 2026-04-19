# Phase 0 Merge Plan — Local → Work Production

This document guides the merge of the local Phase 0 changes into the work
production repo. Work environment has Copilot Chat only (no Claude Code).

---

## What this local branch adds

All changes are from Phase 0 (foundation). Nothing from Phases 1–9 is included.

| File | Change type | Risk |
|------|-------------|------|
| `api/` (entire directory) | New app | Low — additive |
| `core/auth.py` | New file | Low — additive |
| `docs/SOAR_ROADMAP.md` | New file | Low — additive |
| `docs/MERGE_PLAN.md` | New file | Low — additive |
| `tests/api/test_auth.py` | New file | Low — additive |
| `tests/api/__init__.py` | New file | Low — additive |
| `requirements.txt` | New file | Medium — work may already have one |
| `mocktools/settings.py` | Added `"api"` to INSTALLED_APPS; added `MOCKTOOLS_API_TOKEN` | Medium — work version likely has more apps |
| `mocktools/urls.py` | Added `path("api/", include("api.urls"))` | Low — one line add |
| `core/models.py` | Added `("api_call", "API Call")` to `ACTION_TYPES` | Low — additive, no migration needed |
| `.env.example` | Added `MOCKTOOLS_API_TOKEN=change-me-before-use` | Low |
| `CLAUDE.md` | Added roadmap pointer; fixed `apps/api/` → `api/` | Low |
| `.github/copilot-instructions.md` | Fixed `apps/api/` → `api/`; fixed `djangosite/` → `mocktools/`; added roadmap section | Low |
| `static/css/themes.css` | **Deleted** | Medium — verify work version doesn't reference it |
| `static/js/theme.js` | **Deleted** | Medium — verify work version doesn't reference it |

---

## Step 1 — Before leaving home

Confirm the local branch is clean and all tests pass:

```bash
python -m pytest tests/
git status   # should be clean
git log --oneline -5
```

Push local branch to a remote (GitHub, Azure DevOps, etc.):

```bash
git checkout -b phase-0-foundation
git add .
git commit -m "Phase 0: api/ app, core/auth.py, SOAR roadmap, doc fixes"
git push origin phase-0-foundation
```

---

## Step 2 — At work: inventory the production repo

Clone (or pull) the work repo and answer these questions **before touching anything**:

```bash
# 1. Does an api/ or apps/api/ directory already exist?
ls api/ 2>/dev/null && echo "EXISTS" || echo "not found"
ls apps/api/ 2>/dev/null && echo "EXISTS (apps/ prefix!)" || echo "not found"

# 2. Does requirements.txt already exist?
ls requirements.txt 2>/dev/null && echo "EXISTS — must merge" || echo "not found"

# 3. What INSTALLED_APPS does the work version have?
grep -A 20 "INSTALLED_APPS" mocktools/settings.py

# 4. What URL patterns does the work version have?
cat mocktools/urls.py

# 5. What ACTION_TYPES does core/models.py have?
grep -A 15 "ACTION_TYPES" core/models.py

# 6. Are themes.css / theme.js referenced anywhere?
grep -r "themes.css" templates/ static/
grep -r "theme.js" templates/ static/

# 7. Does CLAUDE.md already reference apps/api/ or have other differences?
cat CLAUDE.md
```

Record answers before proceeding. Copilot Chat can help interpret the diffs.

---

## Step 3 — Create a merge branch

```bash
git checkout main         # or master / your default branch
git pull origin main
git checkout -b phase-0-foundation
```

---

## Step 4 — Apply changes in dependency order

Work through these in order. For each group, apply the change, then run
`python manage.py check` before moving to the next group.

### Group A — Pure new files (just copy, no conflicts possible)

Copy these directories/files from the local branch verbatim:

```
api/                          (entire directory)
core/auth.py
docs/SOAR_ROADMAP.md
docs/MERGE_PLAN.md
tests/api/__init__.py
tests/api/test_auth.py
```

If `docs/` doesn't exist in the work repo: `mkdir docs` first.

```bash
python manage.py check    # should still pass — api/ not wired in yet
```

### Group B — core/models.py

Add `("api_call", "API Call")` to the `ACTION_TYPES` list.
**No migration needed** — `choices` is informational only; not enforced at DB level.

```bash
python manage.py check
```

### Group C — settings.py

Two changes:

1. Add `"api"` to `INSTALLED_APPS` — position it after the last local app
   (e.g., after `"soc_admin"` or whatever the last custom app is in the work version).
   **Do not reorder any existing apps.**

2. After the `EMAIL_BACKEND` line, add:
   ```python
   MOCKTOOLS_API_TOKEN = os.environ.get("MOCKTOOLS_API_TOKEN", "")
   ```

```bash
python manage.py check
```

### Group D — mocktools/urls.py

Add one line inside `urlpatterns`:
```python
path("api/", include("api.urls")),
```

Position does not matter but keep it after the existing app URLs for readability.

```bash
python manage.py check
python manage.py runserver   # confirm it starts
```

### Group E — requirements.txt

**If the work repo has no requirements.txt:** copy the local one verbatim.

**If the work repo already has one:** merge both lists, keeping the work
version's pinned versions where they conflict with the local unpinned entries.
The local file adds: `pika`, `httpx`, `pydantic>=2`, `mcp` — these are
almost certainly not in the work version yet.

### Group F — .env.example

Add one line:
```
MOCKTOOLS_API_TOKEN=change-me-before-use
```

Also add `MOCKTOOLS_API_TOKEN=<a-dev-token>` to the local `.env` file
(gitignored — not committed).

### Group G — Documentation files

Apply these changes to `CLAUDE.md`:

1. After the first paragraph, ensure this line is present:
   ```
   SOAR roadmap of record: `docs/SOAR_ROADMAP.md`. Check it before proposing
   new architectural directions. When a phase is completed or a significant
   architectural decision is made, update the Phase Status table and Mermaid
   diagram in that file.
   ```

2. In the **Project layout** block, replace any `apps/api/` entry with:
   ```
   api/                 ← plain Django JsonResponse API endpoints (not DRF, not Ninja)
     endpoints/<domain>/views.py
     endpoints/<domain>/urls.py
   ```

3. In the **Which app does a change belong to?** table, replace
   `apps/api/endpoints/<domain>/views.py` with `api/endpoints/<domain>/views.py`.

4. In the **API layer** section, replace `apps/api/` with `api/`.

Apply these changes to `.github/copilot-instructions.md`:

1. Add the `## SOAR Roadmap` section (see local file for exact text).
2. Replace `apps/api/` with `api/` everywhere.
3. Replace `djangosite/` with `mocktools/` everywhere.
4. Align endpoint shape to `api/endpoints/<domain>/views.py` + `urls.py`.

### Group H — Dead static files (verify first)

Only delete if the grep from Step 2 confirmed zero template/JS references:

```bash
# Run again to be sure
grep -r "themes.css" templates/ static/
grep -r "theme.js" templates/ static/

# If both return nothing:
rm static/css/themes.css
rm static/js/theme.js
```

If the work version references them, **do not delete** — add a ticket instead.

---

## Step 5 — Run the full test suite

```bash
python -m pytest tests/ -v
```

All tests should pass. The six new `tests/api/test_auth.py` tests will fail if:
- `MOCKTOOLS_API_TOKEN` is not in settings (check Group C was applied).
- The `api/` URLs are not wired up (check Group D was applied).

---

## Step 6 — Smoke test the endpoints

```bash
# Start server (with MOCKTOOLS_API_TOKEN set in .env)
python manage.py runserver

# In another terminal:
curl http://localhost:8000/api/health/
# → {"status": "ok"}

curl -i http://localhost:8000/api/whoami/
# → 401

curl -H "Authorization: Bearer $MOCKTOOLS_API_TOKEN" http://localhost:8000/api/whoami/
# → {"authenticated": true, "method": "bearer", ...}
```

---

## Step 7 — Open the PR / MR

Title: `Phase 0: api/ app, core/auth.py, SOAR roadmap foundation`

Body should call out:
- No migrations added (safe to merge alongside any in-flight migration work).
- `api_call` added to `ACTION_TYPES` choices — no schema change.
- `MOCKTOOLS_API_TOKEN` env var is required for the whoami endpoint; health endpoint is open.
- Dead static files removed (confirm grep in Step 2).
- `docs/SOAR_ROADMAP.md` added — roadmap of record for the SOAR buildout.

---

## Potential conflicts and how to handle them

| Situation | Resolution |
|-----------|-----------|
| Work version has `apps/api/` with existing endpoints | Do NOT rename it yet. Keep `apps/api/` for existing endpoints; land the new `api/` app alongside it. File a follow-up ticket to migrate existing endpoints to `api/`. |
| Work `requirements.txt` pins a different Django version | Do not change the Django pin — use whatever the work version specifies. |
| Work `CLAUDE.md` has diverged significantly | Keep work version's unique content; splice in the roadmap pointer and `apps/api/` → `api/` corrections only. |
| Work `core/models.py` already has `api_call` in ACTION_TYPES | Skip that change — already done. |
| Merge conflict in `mocktools/settings.py` | Preserve all work-version INSTALLED_APPS; just ensure `"api"` appears somewhere in the list and `MOCKTOOLS_API_TOKEN` is set. |
| `static/css/themes.css` or `static/js/theme.js` referenced in work templates | Do not delete. Remove the deletion from the diff and create a ticket. |
