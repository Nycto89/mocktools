# tools/ — Adding a New Tool

Adding a tool costs **one new file + one test file**. Nothing else needs to change.

```
tools/categories/<category>/<slug>.py   ← CREATE
tests/tools/<category>/test_<slug>.py   ← CREATE
```

URL, dashboard card, modal, JS, and logging are all automatic.

---

## File skeleton

```python
# tools/categories/<category>/<slug>.py
from tools.forms import FormField, FormSchema   # omit if using modal_template
from tools.registry import register_tool


@register_tool(
    slug="<slug>",           # URL: /tools/<slug>/
    category="<category>",   # directory under categories/
    title="<Display Title>",
    description="<One sentence for the dashboard card.>",
    form_schema=FormSchema(
        fields=[
            FormField(widget="textarea", name="input", label="Input",
                      placeholder="Paste text here…", required=True),
        ],
        submit_label="Run",
        result_widget="textarea",  # "text", "textarea", or "html"
        result_key="result",
        copyable=True,
    ),
)
def <slug>(request, payload):
    text = payload.get("input", "")
    # ... logic ...
    return {"result": processed}
```

**What NOT to add to this file:**
- `@login_required`, `@require_POST`, `@csrf_protect` — automatic
- `log_action(...)` — automatic
- `JsonResponse(...)` for success — return a `dict`

---

## Custom modal (complex UI)

Use `modal_template=` instead of `form_schema=` when the tool needs multiple action buttons, non-standard layout, or custom result rendering.

```python
@register_tool(
    slug="my-tool",
    category="ioc",
    title="My Tool",
    description="…",
    modal_template="dashboard/tools/my-tool_modal.html",
)
def my_tool(request, payload):
    return {"result": process(payload.get("text", ""))}
```

Create `templates/dashboard/tools/my-tool_modal.html`. It has access to `runTool(slug, body)` from `static/dashboard/tools.js`.

---

## FormField widget reference

| widget | Renders as | Extra fields |
|--------|-----------|-------------|
| `"text"` | `<input type="text">` | `placeholder`, `default` |
| `"textarea"` | `<textarea>` | `placeholder`, `default` |
| `"number"` | `<input type="number">` | `placeholder`, `default` (int) |
| `"checkbox"` | `<input type="checkbox">` | `default` (True/False) |
| `"select"` | `<select>` | `options=[(val, label), …]`, `default` |

---

## Category taxonomy

| category | Purpose |
|----------|---------|
| `ioc` | IP/domain/URL/hash lookup, fang/defang, enrichment |
| `email` | Header parsing, sender reputation, link extraction |
| `file` | Hash calc, magic bytes, strings, PE metadata |
| `network` | WHOIS, ASN, CIDR math, port lookup |
| `phishing` | URL rep, domain age, typosquat check |
| `creds` | Password gen, strength check, breach lookup |
| `regex` | Pattern tester |
| `misc` | Overflow; split when > 8 tools |

New category = new directory. No other change.

---

## Checklist before finishing

- [ ] File at `tools/categories/<cat>/<slug>.py`
- [ ] Imports at top, correct order
- [ ] `@register_tool(slug, category, title, description, …)`
- [ ] Function: `def <name>(request, payload):`
- [ ] Returns `dict` (not `JsonResponse`)
- [ ] No decorators, no `log_action` in the file
- [ ] `form_schema` OR `modal_template` set (not both, not neither)
- [ ] Test at `tests/tools/<cat>/test_<slug>.py`
- [ ] No edits to any shared file (`urls.py`, `views.py`, `dashboard/index.html`)
