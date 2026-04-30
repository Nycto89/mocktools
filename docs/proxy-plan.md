# Proxy Registry for Outbound Integrations

The codebase currently has two competing ad-hoc proxy implementations in `settings.py` that need to be replaced by a single canonical mechanism: a per-integration registry that declares a proxy profile, a settings-driven profile table, a `DEV_MODE` switch that rewrites all profiles to zscaler on Windows, and a `get_client(name)` factory that returns a correctly-configured `httpx.Client`.

## Context

Every outbound vendor API call must traverse one of four corporate egress paths:

- **zscaler** — Windows dev boxes (all outbound traffic)
- **app** — RHEL8 prod proxy for one class of destinations
- **cloud** — RHEL8 prod proxy for another class of destinations
- **no_proxy** — direct egress for internal targets (RHEL8 only)

**Before writing any code:** verify each path below exists; the repo may have an `apps/` prefix or a partial `integrations/` directory already. Follow the existing layout — do not create parallel structures.

---

## Phase 0 — Reconcile before writing

1. Grep for: `proxies=`, `proxy=`, `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `httpx.Client(`, `requests.Session(`, any module name containing `proxy`.
2. Read `settings.py` (or `apps/mocktools/settings.py`) end to end. Identify both existing proxy mechanisms, their inputs, outputs, and every call site.
3. Do not delete the old code yet — migration happens in step 5; deletion happens in step 6.
4. If a partial `integrations/` package already exists, extend it rather than creating a parallel structure.

---

## Component diagram

```
settings.py
  PROXIES dict ─────────────────────────────────────────┐
  DEV_MODE flag ────────────────────────────────────────┐│
                                                        ││
integrations/                                           ││
  registry.py                                           ││
    IntegrationSpec ── INTEGRATION_REGISTRY dict        ││
    @register_integration decorator                     ││
                             │                          ││
  clients.py                 │                          ││
    get_client(name) ────────┘    reads ────────────────┘│
      ├─ resolves profile (env override → spec default) ─┘
      ├─ DEV_MODE → force "zscaler"
      ├─ cache: one httpx.Client per resolved profile
      └─ raises UnknownIntegration / UnknownProfile / ProxyConfigError

  <vendor>/client.py
    @register_integration(...)
    class VendorClient:
        def __init__(self):
            self._http = get_client("vendor")  # layer vendor auth on top
```

---

## Contracts

### `settings.py` additions

Place after `MOCKTOOLS_API_TOKEN`, before `DEFAULT_AUTO_FIELD`. Add `import platform` to the stdlib imports at the top of the file.

```python
PROXIES = {
    "zscaler":  {"url": os.environ.get("ZSCALER_PROXY_URL"),  "verify": os.environ.get("ZSCALER_CA_BUNDLE", True)},
    "app":      {"url": os.environ.get("APP_PROXY_URL"),      "verify": os.environ.get("CORP_CA_BUNDLE", True)},
    "cloud":    {"url": os.environ.get("CLOUD_PROXY_URL"),    "verify": os.environ.get("CORP_CA_BUNDLE", True)},
    "no_proxy": {"url": None,                                  "verify": True},
}

_dev_env = os.environ.get("DEV_MODE")
DEV_MODE = (_dev_env.lower() == "true") if _dev_env is not None else (platform.system() == "Windows")
```

Add `"integrations"` to `INSTALLED_APPS`.

### `integrations/exceptions.py`

```python
class UnknownIntegration(KeyError):
    pass

class UnknownProfile(KeyError):
    pass

class ProxyConfigError(RuntimeError):
    pass
```

### `integrations/registry.py`

Mirrors the style of `tools/registry.py` exactly.

```python
from dataclasses import dataclass

INTEGRATION_REGISTRY: dict[str, "IntegrationSpec"] = {}


@dataclass(frozen=True)
class IntegrationSpec:
    name: str
    profile: str           # "zscaler" | "app" | "cloud" | "no_proxy"
    base_url_env: str
    default_timeout: float = 30.0
    cls: type | None = None


def register_integration(name, profile, base_url_env, default_timeout=30.0):
    def decorator(cls):
        INTEGRATION_REGISTRY[name] = IntegrationSpec(
            name=name, profile=profile, base_url_env=base_url_env,
            default_timeout=default_timeout, cls=cls,
        )
        return cls
    return decorator
```

### `integrations/clients.py`

```python
import os

import httpx
from django.conf import settings

from integrations.exceptions import ProxyConfigError, UnknownIntegration, UnknownProfile
from integrations.registry import INTEGRATION_REGISTRY


_client_cache: dict[str, httpx.Client] = {}


def get_client(name: str) -> httpx.Client:
    """
    Return a cached httpx.Client for the named integration.
    Profile resolution: <VENDOR>_PROXY_PROFILE env var → registered default → DEV_MODE rewrite.
    """
    if name not in INTEGRATION_REGISTRY:
        raise UnknownIntegration(name)
    spec = INTEGRATION_REGISTRY[name]

    env_key = f"{name.upper()}_PROXY_PROFILE"
    resolved = os.environ.get(env_key, spec.profile)
    if resolved not in settings.PROXIES:
        raise UnknownProfile(resolved)
    if settings.DEV_MODE:
        resolved = "zscaler"

    if resolved in _client_cache:
        return _client_cache[resolved]

    profile = settings.PROXIES[resolved]
    proxy_url = profile["url"]
    if resolved != "no_proxy" and proxy_url is None:
        raise ProxyConfigError(
            f"Profile '{resolved}' has no URL configured — check env vars"
        )

    client = httpx.Client(
        proxy=proxy_url,
        verify=profile["verify"],
        timeout=spec.default_timeout,
    )
    _client_cache[resolved] = client
    return client
```

Clients are cached by **resolved profile**, so all vendors sharing a profile share one connection pool (4 clients max).

### `integrations/apps.py`

Mirrors `tools/apps.py` style, with per-vendor error isolation directly in `ready()`:

```python
import importlib
import logging
import pkgutil

from django.apps import AppConfig

logger = logging.getLogger(__name__)


class IntegrationsConfig(AppConfig):
    default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"
    name = "integrations"

    def ready(self):
        import integrations

        for _finder, mod_name, _ispkg in pkgutil.walk_packages(
            integrations.__path__, integrations.__name__ + "."
        ):
            if mod_name.endswith(".client"):
                try:
                    importlib.import_module(mod_name)
                except Exception:
                    logger.exception("Failed to load integration module: %s", mod_name)
```

The `*.client` filter ensures only vendor client modules trigger registration, not helper modules.

---

## DEV_MODE resolution

| Registered profile | `DEV_MODE=False`    | `DEV_MODE=True`     |
|--------------------|---------------------|---------------------|
| `app`              | `APP_PROXY_URL`     | `ZSCALER_PROXY_URL` |
| `cloud`            | `CLOUD_PROXY_URL`   | `ZSCALER_PROXY_URL` |
| `no_proxy`         | `None` (direct)     | `ZSCALER_PROXY_URL` |
| `zscaler`          | `ZSCALER_PROXY_URL` | `ZSCALER_PROXY_URL` |

---

## Error handling

| Condition | Behavior |
|-----------|----------|
| `get_client("unknown")` | Raise `UnknownIntegration` |
| Profile not in `settings.PROXIES` | Raise `UnknownProfile` |
| Non-`no_proxy` profile with `url=None` | Raise `ProxyConfigError` at factory time (fail-fast, not mid-request) |
| `<VENDOR>_PROXY_PROFILE` set to invalid name | Raise `UnknownProfile` |
| Vendor module import fails during startup | Log via `logger.exception`; startup continues |
| Network error during request | Propagate native `httpx` exceptions; do not wrap |

---

## Implementation order

1. **Phase 0 audit** — grep + read; note call sites; no code yet.
2. **Settings** — add `PROXIES`, `DEV_MODE`, `"integrations"` in `INSTALLED_APPS`; update `.env.example`.
3. **Skeleton** — create `integrations/{__init__.py, apps.py, registry.py, exceptions.py, clients.py}`. No vendors yet. Run `python manage.py check` — should pass.
4. **Tests** — `tests/integrations/test_registry.py` and `tests/integrations/test_clients.py`. Run them; they should pass without any vendor registered.
5. **Migrate callers** — register each vendor as an integration; move every existing proxy call site to `get_client(name)`.
6. **Delete old impls** — single commit; re-run the Phase 0 grep to verify hits land only in `integrations/clients.py` and `settings.py:PROXIES`.
7. **Add vendors** — one `integrations/<vendor>/client.py` per integration as the team adds them.

Steps 1–6 are this plan's scope. Step 7 follows the same template each time.

---

## Files to create or modify

**Create:**
- `integrations/__init__.py` — empty
- `integrations/apps.py` — `IntegrationsConfig` with `ready()` auto-discovery
- `integrations/registry.py` — `IntegrationSpec`, `INTEGRATION_REGISTRY`, `@register_integration`
- `integrations/clients.py` — `get_client`, profile resolution, `_client_cache`
- `integrations/exceptions.py` — `UnknownIntegration`, `UnknownProfile`, `ProxyConfigError`
- `tests/integrations/__init__.py` — empty
- `tests/integrations/test_registry.py`
- `tests/integrations/test_clients.py`

**Modify:**
- `settings.py` — add `import platform`, `PROXIES` dict, `DEV_MODE`, `"integrations"` in `INSTALLED_APPS`; delete both old proxy implementations in step 6
- `.env.example` — add `ZSCALER_PROXY_URL`, `APP_PROXY_URL`, `CLOUD_PROXY_URL`, `ZSCALER_CA_BUNDLE`, `CORP_CA_BUNDLE`, `DEV_MODE`
- Every caller of the old proxy mechanisms — migrate to `get_client(name)`

**Reuse (do not duplicate):**
- Decorator + registry dict pattern from `tools/registry.py`
- `pkgutil.walk_packages` auto-discovery from `tools/categories/__init__.py` (adapted with error isolation in `ready()`)
- `python-dotenv` already loaded in `settings.py` — no re-add
- `httpx` already in `requirements.txt` — no new dependency

---

## Key test cases (`tests/integrations/test_clients.py`)

- `get_client("unknown")` → `UnknownIntegration`
- Registered vendor with `profile="app"`, `APP_PROXY_URL` unset, `DEV_MODE=False` → `ProxyConfigError`
- `DEV_MODE=True` → client proxy matches `ZSCALER_PROXY_URL` regardless of registered profile (including `no_proxy`)
- `<VENDOR>_PROXY_PROFILE=cloud` env var overrides registered `profile="app"` → client uses cloud URL
- `<VENDOR>_PROXY_PROFILE=invalid` → `UnknownProfile`
- Two `get_client` calls for the same vendor return the same `httpx.Client` instance (cache hit)
- Patch `importlib.import_module` to raise for one module → `IntegrationsConfig.ready()` completes; other vendors still registered

---

## Acceptance criteria

1. `python manage.py check` — no errors.
2. `python -m pytest tests/integrations/` — all pass.
3. `python manage.py shell -c "from integrations.clients import get_client; print(get_client('<vendor>'))"` — returns `<httpx.Client ...>`.
4. `grep -rn "proxies=\|HTTP_PROXY\|HTTPS_PROXY" . --include="*.py"` — hits only `integrations/clients.py` and `settings.py:PROXIES`.
5. A deliberately broken `integrations/broken/client.py` (`raise RuntimeError` at module top) — `python manage.py check` still passes; `broken` absent from registry; other vendors present.

---

## Open items / assumptions

- **CA bundle contents** — `ZSCALER_CA_BUNDLE` and `CORP_CA_BUNDLE` must be populated with correct PEM paths by whoever owns the hosts. Leaving them unset defaults to system trust (`True`), which is correct if the proxies don't do TLS inspection.
- **No proxy credentials required** — design has no hooks for proxy auth. If that changes, add an optional `auth_env` field to the profile dict.
- **Vendor auth is out of scope** — Bearer, basic, NTLM/Kerberos, mTLS are each vendor's concern inside their own `client.py`.
- **Connection pool sizing** — `httpx.Client` defaults; revisit if any vendor has high-concurrency needs.
