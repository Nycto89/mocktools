---
applyTo: "tools/categories/**,templates/dashboard/**,static/dashboard/**"
---

# Tools App — Adding a New Tool

> These instructions activate for files under `tools/categories/`, `templates/dashboard/`, and `static/dashboard/`.
> Update the `applyTo` glob if this project moves tools to `apps/tools/categories/`.

## The recipe — one file, zero shared-file edits

Adding a tool costs **one new Python file** + **one new test file**. Nothing else.

```
tools/categories/<category>/<slug>.py   ← CREATE THIS
tests/tools/<category>/test_<slug>.py   ← CREATE THIS
```

URL registration, dashboard card, modal, JS handler, and logging are all **automatic**.

---

## File skeleton (simple tool — generic modal)

```python
# tools/categories/<category>/<slug>.py
from tools.forms import FormField, FormSchema
from tools.registry import register_tool


@register_tool(
    slug="<slug>",             # URL path: /tools/<slug>/
    category="<category>",    # directory name under categories/
    title="<Display Title>",
    description="<One sentence shown on the dashboard card.>",
    form_schema=FormSchema(
        fields=[
            FormField(widget="textarea", name="input", label="Input",
                      placeholder="Paste text here…", required=True),
            # Add more FormField entries as needed (see widget reference below)
        ],
        submit_label="Run",    # button label in the modal
        result_widget="textarea",  # "text", "textarea", or "html"
        result_key="result",   # key in the returned dict to display
        copyable=True,
    ),
)
def <slug>(request, payload):
    text = payload.get("input", "")
    # ... tool logic here ...
    return {"result": processed}
```

**What the decorator provides automatically:**
- `@login_required` + `@require_POST` + `@csrf_protect` decorator stack
- JSON body parsing (`payload` is already the parsed dict)
- Schema validation (returns 400 if a required field is missing)
- `log_action(request, "tool_use", tool_name="<slug>", ...)` call
- URL registration at `/tools/<slug>/`
- Dashboard card + generic modal + JS wired via `runToolGeneric`

---

## Worked example — URL decoder (simple tool)

```python
# tools/categories/ioc/decode_url.py
from urllib.parse import unquote

from tools.forms import FormField, FormSchema
from tools.registry import register_tool


@register_tool(
    slug="decode-url",
    category="ioc",
    title="URL Decoder",
    description="Percent-decode URL-encoded strings for IOC analysis.",
    form_schema=FormSchema(
        fields=[
            FormField(widget="textarea", name="input", label="Encoded URL(s)",
                      placeholder="Paste URL-encoded text…", required=True),
        ],
        submit_label="Decode",
        result_widget="textarea",
        result_key="result",
    ),
)
def decode_url(request, payload):
    return {"result": unquote(payload.get("input", ""))}
```

---

## Custom modal (complex UI — two buttons, non-standard result)

Use `modal_template=` when the tool needs multiple action buttons, non-standard form layout, or custom result rendering (highlighted HTML, tables, etc.).

```python
@register_tool(
    slug="my-tool",
    category="ioc",
    title="My Tool",
    description="…",
    modal_template="dashboard/tools/my-tool_modal.html",
    # form_schema omitted — custom modal handles its own form
)
def my_tool(request, payload):
    # payload is the raw parsed JSON from the client
    text = payload.get("text", "")
    mode = payload.get("mode", "default")
    return {"result": process(text, mode)}
```

Custom modal template at `templates/dashboard/tools/my-tool_modal.html` — uses Bootstrap 5, SOC theme vars, calls `runTool(slug, body)` from `static/dashboard/tools.js`.

---

## FormField widget reference

| widget | HTML element | Key fields |
|--------|-------------|------------|
| `"text"` | `<input type="text">` | `placeholder`, `default` |
| `"textarea"` | `<textarea>` | `placeholder`, `default` |
| `"number"` | `<input type="number">` | `placeholder`, `default` (int) |
| `"checkbox"` | `<input type="checkbox">` | `default` (True/False) |
| `"select"` | `<select>` | `options=[(val, label), …]`, `default` |

---

## Category taxonomy (starter set)

| category | Tools |
|----------|-------|
| `ioc` | IP/domain/URL/hash lookup, fang/defang, enrichment |
| `email` | Header parsing, sender reputation, link extraction |
| `file` | Hash calc, magic bytes, strings, PE metadata |
| `network` | WHOIS, ASN, CIDR math, port lookup |
| `phishing` | URL reputation, domain age, typosquat check |
| `creds` | Password gen, strength check, breach lookup |
| `regex` | Pattern tester |
| `misc` | Anything that doesn't fit; split when > 8 tools |

New category = new directory under `tools/categories/`. No other change needed.

---

## Checklist — verify before finishing

- [ ] File at `tools/categories/<cat>/<slug>.py`
- [ ] `@register_tool(slug=..., category=..., title=..., description=..., ...)`
- [ ] Function signature: `def <name>(request, payload):`
- [ ] Returns a `dict` (not `JsonResponse`)
- [ ] No `@login_required`, `@require_POST`, `@csrf_protect` in this file
- [ ] No `log_action(...)` call in this file
- [ ] `form_schema` set OR `modal_template` set (not both, not neither)
- [ ] Test at `tests/tools/<cat>/test_<slug>.py`
- [ ] No edits to `urls.py`, `views.py`, `dashboard/index.html`, or any shared file

---

## runTool JS API (for custom modal templates)

```js
// Defined in static/dashboard/tools.js — always available on the dashboard page
async function runTool(slug, body)
// Returns the parsed JSON response object, or null on network error.
// CSRF header is added automatically (CSRF constant defined in index.html).

function copyText(id)   // copies value/innerText of element by id
function escHtml(s)     // escapes < > & for safe innerHTML insertion
```

Generic-modal tools use `runToolGeneric(slug, resultKey)` — no custom JS needed.
