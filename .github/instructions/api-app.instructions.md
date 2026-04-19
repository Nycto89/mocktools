---
applyTo: "apps/api/**"
---

# API App — Adding a New Endpoint

> These instructions activate for files under `apps/api/`.
> This app does NOT use DRF or Ninja — it uses plain Django `JsonResponse`.

## Directory structure

```
apps/api/
  urls.py                       ← include()s each domain urls module
  endpoints/
    <domain>/
      __init__.py
      views.py                  ← function views returning JsonResponse
      urls.py                   ← app_name = "api_<domain>", urlpatterns
```

## View convention

Same decorator stack and logging discipline as `tools/categories/`, but no registry — register URLs manually.

```python
# apps/api/endpoints/<domain>/views.py
import json

from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from core.utils import log_action


def _parse_json(request):
    try:
        return json.loads(request.body), None
    except (json.JSONDecodeError, ValueError) as e:
        return None, JsonResponse({"error": f"Invalid JSON: {e}"}, status=400)


# ---- <EndpointName> -------------------------------------------------------

@login_required
@require_POST
@csrf_exempt   # use csrf_exempt for machine callers; use csrf_protect for browser callers
def my_endpoint(request):
    data, err = _parse_json(request)
    if err:
        return err

    # ... logic ...

    log_action(request, "api_call", tool_name="<domain>.<endpoint>", detail="…")
    return JsonResponse({"result": result})
```

## URL registration

```python
# apps/api/endpoints/<domain>/urls.py
from django.urls import path
from . import views

app_name = "api_<domain>"
urlpatterns = [
    path("my-endpoint/", views.my_endpoint, name="my_endpoint"),
]

# apps/api/urls.py  — add one include() per domain
from django.urls import include, path

urlpatterns = [
    path("<domain>/", include("apps.api.endpoints.<domain>.urls")),
]
```

## Auth

- **Session auth** (browser / dashboard-initiated): use `@login_required` + `@csrf_protect`
- **Machine callers** (scripts, XSOAR): use `@csrf_exempt` + a token-check decorator (implement in `core/auth.py` when needed)

## MUST NOT

- MUST NOT import DRF (`rest_framework`) or Django Ninja
- MUST NOT import from `tools.categories.*` directly — extract shared logic to `core/` helpers
- MUST NOT skip `log_action`
- MUST NOT return ad-hoc `{"error": ...}` dicts — use `JsonResponse({"error": "…"}, status=4xx)` consistently

## Checklist — new endpoint

- [ ] View in `apps/api/endpoints/<domain>/views.py`
- [ ] Imports at top, correct order
- [ ] `@login_required` + `@require_POST` + correct CSRF decorator
- [ ] `_parse_json` used for POST body
- [ ] `log_action` called on success
- [ ] URL in `apps/api/endpoints/<domain>/urls.py`
- [ ] Domain urls included in `apps/api/urls.py`
- [ ] Test at `tests/api/<domain>/test_<endpoint>.py`
