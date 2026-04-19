# mocktools → SOAR Platform: Phased Build Order

## Context

**mocktools** today is a Django 6.0.3 + MongoDB site with a `@register_tool` decorator, 3 tools (defang, password-gen, regex), an `ActivityLog` audit trail, and `is_staff` admin pages. No SOAR features, no API surface, no chat, no LogPose integration.

The vision: evolve mocktools into
1. The **control plane** in front of LogPose (sibling Python event-driven SOAR engine at `../LogPose` — RabbitMQ + runbooks + Splunk forwarding; itself incomplete).
2. A credible **replacement for XSOAR 6.14** (the team's current commercial SOAR).
3. The host of a **SOCBot** chat assistant backed by an **MCP server** that exposes mocktools tools and LogPose actions to an enterprise LLM.

### Confirmed decisions
- LogPose stays a **separate service**; mocktools talks to it over RabbitMQ + LogPose's two FastAPI services (dashboard `:8080`, universal ingest `:8090`).
- All SOAR state persists in **MongoDB** via `django-mongodb-backend`.
- LLM is an **enterprise HTTP API** — design a thin provider-agnostic client; **no vendor SDKs**.
- Chat transport is **Server-Sent Events** (ASGI is already configured; not adding Channels).
- **SOCBot is the top-priority user-visible feature** — sequenced as Phase 1 immediately after foundation work. Its MCP tool surface grows with each subsequent phase.

### Three interleaved tracks
- **A. LogPose integration** — proxy reads, drain queues to Mongo, replay from DLQ, ingest from mocktools.
- **B. SOCBot + MCP** — tool registry second instance, SSE chat dock, agentic loop with the enterprise LLM. **Ships in Phase 1**; every later phase adds MCP tools.
- **C. SOAR completeness** — Incident → Case → Indicator → RBAC → notifications → reporting → playbooks → cutover.

### SOCBot tool surface grows with each phase

| Phase | New MCP tools available to SOCBot |
|---|---|
| 1 | `run_tool`, `list_tools` (auto-exposes the 3 existing dashboard tools — defang, password-gen, regex) |
| 2 | `logpose_overview`, `logpose_queues`, `logpose_routes`, `logpose_runbooks` |
| 3 | `search_incidents`, `get_incident`, `replay_incident`, `close_incident` |
| 4 | `dispatch_to_logpose` |
| 5 | `search_indicators`, `get_indicator`, `create_case`, `add_to_case` |
| 6 | `notify`, `list_channels` (RBAC enforced on every tool from this phase forward) |
| 7 | `search` (cross-cutting), `run_report` |
| 8 | `list_playbooks`, `run_playbook`, `get_playbook_run` |
| 9 | `lookup_intel` |

### Architectural calls made up front

- **App namespace**: top-level Django apps matching existing `core/`, `accounts/`, `dashboard/`, `tools/`, `soc_admin/`. New apps land at top level: `api/`, `integrations/`, `incidents/`, `socbot/`, `notifications/`, etc.
- **Internal vs external tool dispatch**: each tool registered once (dashboard tools in `tools.registry`; SOCBot-only tools in `socbot.mcp.registry`). MCP server wraps registries for external clients. Internal SOCBot agent dispatches directly via registry — no localhost MCP roundtrip.
- **Long-lived workers run as sidecar processes/pods**, not inside the web process. `drain_logpose`, `run_playbook_worker`, `run_scheduler` are management commands for systemd units (RHEL8 prod) or sibling pods (OpenShift).
- **Audit log everything**: every machine call, replay, ingest, notify, playbook run calls `core.utils.log_action`.
- **Idempotency on replay/ingest**: every write that can fire repeated alerts accepts an idempotency key; mocktools tracks recent keys for ~24h.

### Non-goals (explicitly NOT doing)
- Replacing LogPose's pipeline with a Python-in-Django reimplementation.
- Building a vendor LLM client (Anthropic/OpenAI/Bedrock SDK).
- Django Channels / websockets / Redis.
- A drag-and-drop visual playbook graph editor (list-of-steps editor only).
- Multi-tenancy in v1.
- Replacing Splunk as the system-of-record for raw alerts.

## Phase Status

| Phase | Name | Track | Status |
|:-----:|------|:-----:|:------:|
| 0 | Foundation, Hygiene & Plan-of-Record | — | ✅ Complete |
| 1 | SOCBot + MCP Skeleton | B | ⬜ Pending |
| 2 | LogPose Read-Side Integration | A | ⬜ Pending |
| 3 | Incident Model + Queue Drain + DLQ Replay | A + C | ⬜ Pending |
| 4 | LogPose Write-Side (Ingest from mocktools) | A | ⬜ Pending |
| 5 | Indicators & Cases | C | ⬜ Pending |
| 6 | RBAC + Outbound Notifications | C | ⬜ Pending |
| 7 | Dashboards, Reporting, Search, Scheduled Jobs | C | ⬜ Pending |
| 8 | Playbook DSL | A + C | ⬜ Pending |
| 9 | XSOAR Cutover Tooling | A + C | ⬜ Pending |
| 10+ | Stretch | — | ⬜ Future |

```mermaid
graph LR
    P0("Phase 0 ✅\nFoundation") --> P1("Phase 1\nSOCBot + MCP")
    P1 --> P2("Phase 2\nLogPose Read")
    P2 --> P3("Phase 3\nIncidents + DLQ")
    P3 --> P4("Phase 4\nLogPose Write")
    P3 --> P5("Phase 5\nIndicators & Cases")
    P4 --> P5
    P3 --> P6("Phase 6\nRBAC + Notify")
    P5 --> P6
    P5 --> P7("Phase 7\nDashboards + Search")
    P6 --> P7
    P6 --> P8("Phase 8\nPlaybooks")
    P5 --> P8
    P7 --> P8
    P8 --> P9("Phase 9\nXSOAR Cutover")

    style P0 fill:#2d6a2d,color:#fff
```

---

### Risk register
- **LogPose feature gaps**: GuardDuty/EKS runbooks aren't implemented. Track A must work against LogPose's *current* surface, not its roadmap.
- **RabbitMQ ops** — first time mocktools owns a queue consumer (Phase 3). Health checks + lag alerting on `drain_logpose` are mandatory.
- **Enterprise LLM API** — provider-agnostic client buys flexibility but unknown latency/throughput. The **mock LLM client** (Phase 1) lets the dock ship dark while the real API is procured.
- **MongoDB Atlas Search availability** — Phase 7 search assumes it's enabled; if not, fall back to indexed prefix queries.
- **MCP SDK transport stability** — Streamable HTTP is the chosen MCP transport; validate end-to-end in Phase 1 before committing UI work.
- **MIGRATION_MODULES contradiction** — `settings.py` maps `core` to `mongo_migrations.core`; `CLAUDE.md` says never add to `mongo_migrations/`. Resolve in Phase 3 ticket: either drop `core` from `MIGRATION_MODULES` or document the exception.

---

## Phase 0 — Foundation, Hygiene & Plan-of-Record ✅

**Status: Complete** (delivered with this commit)

**What was built:**
- `api/` top-level Django app mounted at `/api/`
- `core/auth.py` with `@token_required` / `@token_or_login` decorators
- `GET /api/health/` (open) and `GET /api/whoami/` (token-required)
- `requirements.txt` pinning all deps including pika + mcp for future phases
- `docs/SOAR_ROADMAP.md` (this file)
- Fixed `CLAUDE.md` and `.github/copilot-instructions.md`: `apps/api/` → `api/`, `djangosite/` → `mocktools/`
- Deleted dead files `static/css/themes.css`, `static/js/theme.js`
- Added `("api_call", "API Call")` to `ActivityLog.ACTION_TYPES`
- `tests/api/test_auth.py` covering all auth paths

---

## Phase 1 — SOCBot + MCP Skeleton (Track B — top priority)

**Goal:** Ship a working SOCBot chat dock that can call the existing dashboard tools through an agentic loop. Streamed via SSE. **Staff-only initially** (lifts in Phase 6 when RBAC is real).

**Why now:** The `@register_tool` decorator already exposes 3 working tools (defang, password-gen, regex). A `run_tool(slug, payload)` MCP tool **auto-exposes all of them to SOCBot with zero per-tool wrapper code**.

**Architecture:**
- **Tool registry** in `socbot/mcp/registry.py` with `@register_mcp_tool(name, description, input_schema, permissions=[])`. Same `pkgutil.walk_packages` auto-discovery from `socbot/apps.py:ready()`.
- **MCP server** (`socbot/mcp/server.py`) wraps the registry for external clients via Streamable HTTP transport, mounted at `/mcp/` via ASGI sub-app. Token auth.
- **Internal agent** (`socbot/agent.py`) dispatches tool calls **directly via the registry** — no localhost MCP roundtrip.

**Deliverables:**
- New `socbot/` app.
- MCP tools: `run_tool(slug, payload)` (auto-exposes dashboard tools), `list_tools()`.
- `socbot/llm/client.py` — abstract `LLMClient`. `EnterpriseHTTPClient` reads `LLM_API_URL`, `LLM_API_KEY`, `LLM_MODEL`. `MockLLMClient` for local dev — selected via `LLM_PROVIDER=mock|enterprise`.
- `socbot/agent.py` — agentic loop. Bounded `MAX_TOOLS_PER_TURN` (default 10).
- SSE endpoint `POST /socbot/chat/` → `text/event-stream` with `token`, `tool_call_start`, `tool_call_done`, `done`, `error` frames.
- Models: `ChatSession(user, started_at, title)` + `ChatMessage(session, role, content, tool_calls JSON, created_at)`.
- Chat dock in `templates/socbot/_chat_dock.html`, injected from `base.html`. `static/socbot/{chat.css,chat.js}`.

**Critical files:**
- `socbot/{__init__.py,apps.py,views.py,urls.py,models.py,agent.py,migrations/}`
- `socbot/mcp/{server.py,registry.py,tools/run_tool.py}`
- `socbot/llm/{client.py,enterprise_http.py,mock.py}`
- `templates/socbot/_chat_dock.html`, `static/socbot/{chat.css,chat.js}`
- Modify `templates/base.html`, `mocktools/asgi.py`

**Reuse:** `pkgutil.walk_packages` from `tools/apps.py:ToolsConfig.ready()`. Tweaks dock pattern from `templates/base.html` lines 122–153.

**Depends on:** Phase 0.

---

## Phase 2 — LogPose Read-Side Integration (Track A)

**Goal:** Surface LogPose pipeline state inside mocktools. Adds LogPose-aware MCP tools to SOCBot.

**Deliverables:**
- `integrations/logpose/client.py`: `LogPoseClient` over `httpx.Client`. Methods: `queues()`, `metrics()`, `routes()`, `runbooks()`, `overview()`, `ingest(payload, *, idempotency_key=None)`. Env: `LOGPOSE_DASHBOARD_URL`, `LOGPOSE_INGEST_URL`, `LOGPOSE_INGEST_TOKEN`.
- Proxy endpoints under `api/endpoints/logpose/` behind `@token_or_login` with ~5s in-memory cache.
- "LogPose" sidebar section with Pipeline page (queues + routes + runbooks tables; JS poller every 10s).
- Topbar health dot bound to `LogPoseClient.overview()`.
- `core/context_processors.py:logpose_status` context processor.
- MCP tools: `logpose_overview`, `logpose_queues`, `logpose_routes`, `logpose_runbooks`.

**Critical files:**
- `integrations/__init__.py`, `integrations/apps.py`, `integrations/logpose/{client.py,views.py,urls.py}`
- `api/endpoints/logpose/{views.py,urls.py}`
- `socbot/mcp/tools/logpose.py`
- Modify `templates/{base.html,dashboard/index.html}`, `core/context_processors.py`

**Depends on:** Phases 0–1.

---

## Phase 3 — Incident Model + Queue Drain + DLQ Replay UI (Tracks A + C)

**Goal:** mocktools becomes the **system of record** for alert lifecycle. First XSOAR-equivalent feature.

**Deliverables:**
- `incidents/` app. Models: `Incident`, `IncidentNote`, `IdempotencyKey` (TTL 24h).
- `integrations/logpose/consumer.py` — `RabbitMQConsumer` (mirrors LogPose structure; no LogPose import).
- `incidents/management/commands/drain_logpose.py` — long-lived sidecar consuming `enriched` + `alerts.dlq` queues.
- Views: incident list (filterable), detail (tabs: Raw/Extracted/Notes/DLQ), replay (idempotent), close.
- `api/endpoints/incidents/` — list, detail, create, add-note, replay. Token-auth.
- MCP tools: `search_incidents`, `get_incident`, `replay_incident`, `close_incident`.

**Critical files:**
- `incidents/{__init__.py,apps.py,models.py,views.py,urls.py,management/commands/drain_logpose.py,migrations/}`
- `integrations/logpose/consumer.py`
- `api/endpoints/incidents/{views.py,urls.py}`
- `socbot/mcp/tools/incidents.py`

**Reuse:** Filter UI from `soc_admin/views.py:logs_view`. `LogPoseClient.ingest` from Phase 2.

**Depends on:** Phases 0–2.

---

## Phase 4 — LogPose Write-Side: Ingest from mocktools (Track A)

**Goal:** Close the loop. Make mocktools an origin of LogPose alerts. First XSOAR cutover seam.

**Deliverables:**
- `tools/categories/triage/dispatch.py` via `@register_tool`.
- `api/endpoints/triage/views.py` — `POST /api/triage/dispatch/`, token-auth, rate-limited. **First XSOAR REST API redirect target.**
- MCP tool: `dispatch_to_logpose`.
- `incidents/management/commands/backfill_from_mongo.py` — one-shot historical seed.

**Depends on:** Phases 0–3.

---

## Phase 5 — Indicators & Cases (Track C)

**Decision #1 (mid-roadmap):** Flip 1–2 low-risk XSOAR integrations to `/api/triage/dispatch/` here to find latency/auth issues early.

**Goal:** Add SOAR primitives that turn raw alerts into investigable units.

**Deliverables:**
- `cases/` app (or extend `incidents/models.py`). Models: `Indicator`, `IndicatorOccurrence`, `Case`, `CaseIncident`.
- IOC extractor runs during `drain_logpose` upsert. Lifts regex into `core/ioc_patterns.py`.
- UI: `/indicators/`, `/cases/` with full filter/search/detail views.
- MCP tools: `search_indicators`, `get_indicator`, `create_case`, `add_to_case`.
- Enrichment seed: `tools/categories/enrich/virustotal.py` (mock if no key).

**Depends on:** Phases 3–4.

---

## Phase 6 — RBAC + Outbound Notifications (Track C)

**Decision #2:** `Role` (named permission bundle) + `UserRole` M2M. Seed `analyst`, `senior_analyst`, `admin`.

**Goal:** Lock down who can do what; let the platform reach outward. **Removes staff-only gate on SOCBot.**

**Deliverables:**
- `Role`, `UserRole` models. Permission enforcement in `tools/views_base.py` and MCP registry.
- `notifications/` app: `Channel`, `NotificationRule` models; `dispatcher.py` via Django signals; channels: Slack, email, webhook, PagerDuty, Jira.
- MCP tools: `notify`, `list_channels`.
- Drop `@staff_login_required` from SOCBot dock.

**Depends on:** Phases 3, 5.

---

## Phase 7 — Dashboards, Reporting, Search, Scheduled Jobs (Track C)

**Goal:** Management visibility + cross-cutting search + scheduled work.

**Deliverables:**
- Analytics dashboard at `/admin-panel/` using vendored `static/chartjs/`.
- `Report` model; on-demand and scheduled.
- `scheduled_jobs/` app — homegrown scheduler (`croniter` + asyncio), run as sidecar.
- Full-text search via MongoDB Atlas Search (fallback: indexed prefix). Covers incidents, indicators, cases, chat sessions.
- MCP tools: `search`, `run_report`.

**Depends on:** Phases 3, 5, 6.

---

## Phase 8 — Playbook DSL (Tracks A + C)

**Decision #3:** List-of-steps DSL editor (not drag-drop graph). Versioned. `tool` step type reuses `tools.registry` slugs.

### Phase 8a — Engine + list editor + automated steps
- `playbooks/` app. Models: `Playbook` (versioned), `PlaybookRun`, `PlaybookTask`.
- DSL: steps with `id`, `type ∈ {tool, http, branch, set}`, templated `inputs`, `on_success`/`on_failure`.
- `python manage.py run_playbook_worker` sidecar.
- MCP tools: `list_playbooks`, `run_playbook`, `get_playbook_run`.

### Phase 8b — Human-in-the-loop + war rooms
- `human_task` step type — pauses run, posts to "My tasks", resumes on submission.
- Case notes promoted to full timeline with @mentions and embedded run output.

**Depends on:** Phases 3, 5, 6, 7.

---

## Phase 9 — XSOAR Cutover Tooling (Tracks A + C)

**Decision #4:** Retire XSOAR for tier-1 SOC workflows after Phase 9; sunset long-tail commercial integrations over Q+1.

**Sketch:**
- `api/endpoints/xsoar_compat/` — subset of XSOAR REST API shapes for config-only client migration.
- Bidirectional integration framework: `Integration` model with declarative pull/push sides.
- Marketplace-lite: private Git-backed catalogue; `python manage.py install_integration <name>`.
- Threat-intel feeds populating `Indicator` from MISP/OTX/internal sources.
- `python manage.py import_xsoar_dump` for historical incident search.
- MCP tool: `lookup_intel(value)`.

**Depends on:** Phases 0–8.

---

## Phase 10+ — Stretch

True multi-tenancy; mobile-responsive UI; graph-style playbook editor; federated MCP (expose mocktools' MCP server to Claude Desktop); Temporal/Airflow swap-in; ML-based dedup/correlation; Splunk read-side enrichment tools.

---

## XSOAR-replacement honesty check

| Capability | MVP at | Parity at | Stretch |
|---|---|---|---|
| In-page chat with tool use | **Phase 1** | Phase 6 (RBAC-aware) | Phase 10+ (federated MCP) |
| Incident lifecycle | Phase 3 | Phase 5–6 | — |
| DLQ replay | Phase 3 | Phase 3 | — |
| Case management | Phase 5 | Phase 8b (war rooms) | — |
| Indicators / threat intel | Phase 5 | Phase 9 (feeds) | — |
| Playbook editor | Phase 8a (list) | Phase 10+ (graph) | drag-drop |
| Human-in-the-loop tasks | Phase 8b | Phase 8b | — |
| RBAC / multi-tenancy | Phase 6 | Phase 10+ | true multi-tenant |
| Outbound notifications | Phase 6 | Phase 6 | — |
| Search / dashboards / reports | Phase 7 | Phase 7 | — |
| Bidirectional integrations | Phase 9 | Phase 9 | per-integration long tail |
| Versioned playbooks | Phase 8a | Phase 8a | — |

**SOCBot ships at end of Phase 1** — staff-only, small tool surface, but live and demo-able. **Credible "XSOAR-lite MVP" lands at end of Phase 6** (3–5 months focused work).

---

## Cross-cutting reminders

- Every new `AppConfig` sets `default_auto_field = "django_mongodb_backend.fields.ObjectIdAutoField"`.
- Every dashboard tool uses `@register_tool`; every SOCBot tool uses `@register_mcp_tool` — never write new views in `tools/`.
- Every machine-callable surface goes through `@token_required` from `core/auth.py`.
- Every audit-relevant action calls `log_action(...)`.
- Long-lived workers deploy as sidecars — never start them from `apps.py:ready()`.
- Every alert-firing write accepts an idempotency key.
- The SOCBot dock is global from Phase 1 onward via `templates/base.html` (staff-gated until Phase 6).
- Update this file as phases close.
