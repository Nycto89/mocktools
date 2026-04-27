# Plan Request: Legal Hold Collection Automation (SOCTools Django App)

I need your help producing a complete implementation plan for a new
Django app inside our SOCTools codebase. Read this entire brief, then
read the SOCTools codebase, then work with me to produce the plan.
Don't start writing code. We're in plan mode.

## What we're building
A new Django app inside SOCTools (our internal tooling site) that
automates legal-hold data collection on target endpoints via
CrowdStrike Falcon's Real Time Response (RTR) API. The app will
accept a campaign spec (matter metadata, host list, executable
reference, command-line args), deploy and run the executable on each
host via RTR put+run, track per-host collection status, and expose
both a REST API and a campaign dashboard for legal and SOC
visibility.

This replaces a current manual process where a SOC operator receives
a host list from legal counsel and executes collection steps by hand.

This is the FIRST new workflow being built in the Django version of
SOCTools. Patterns established here will become the reference for
future SOCTools apps - the plan should reflect that.

## How I want you to work this plan with me

This is plan mode. Do not write production code. Produce a plan,
verify assumptions against the SOCTools codebase, surface gaps, and
ask me when you need a decision I haven't made.

Before proposing any design element, READ the SOCTools codebase and
report what you found. Specifically, before you can produce a
complete plan, you need to investigate and report on:

- How existing SOCTools apps are laid out (directory structure,
  module organization, what lives in models.py vs services vs tasks)
- How SOCTools accesses MongoDB (ORM wrapper? raw pymongo? djongo?
  mongoengine? custom abstraction?)
- How async tasks are registered and invoked (I suspect Django-Q,
  but confirm from the codebase - do not assume)
- How existing apps declare REST API endpoints (DRF ViewSets?
  function-based views? custom pattern?) and how API versioning is
  handled
- How authentication and permissions are wired into views
- How admin-assigned permissions are checked in code, and what the
  existing permission names look like
- How the existing audit logging works: what fields it captures
  (I know it has IP, endpoint, time - confirm what else), where
  writes happen (middleware, decorator, explicit calls), what
  collection/table it writes to, whether it captures actor identity,
  whether it has a free-form context field, and whether it's
  append-only by construction or by convention
- How secrets are loaded today (currently .env, but identify the
  exact loader function/pattern)
- How tests are organized and what fixtures/factories already exist
- Code style conventions actually in use, beyond the formal tooling
  standards (ruff/mypy/pytest)
- Whether any Falcon/CrowdStrike integration already exists in
  SOCTools (FalconPy wrapper, credential loader, etc.) - if it does,
  the legal hold app must extend it, not duplicate it

Produce a written report of those findings before proposing the
legal hold design. If you cannot find a pattern in the codebase,
say so explicitly rather than inventing one. If you need me to
point you at specific directories, ask.

After the codebase survey, work with me iteratively on the plan.
For each design area below, propose an approach grounded in what
you found, flag the open questions, and ask me to decide. Do not
fill in answers I haven't given you.

## Design areas the plan needs to cover

1. App layout and naming inside SOCTools
2. Domain models (LegalHoldCampaign and HostCollectionJob) and the
   explicit per-host state machine
3. MongoDB schema for campaigns, host jobs, and the domain audit log
4. The REST API surface (endpoints, request/response shapes,
   versioning, error semantics)
5. The async orchestration approach for the cd -> put -> run flow,
   including 600-second session refresh and ~500-host batch chunking
6. The FalconClient abstraction (interface, where it lives, how
   credentials load, how it can later be swapped for a LogPose-
   delegating client without touching consumers)
7. The domain audit log (collection shape, append-only enforcement,
   what events are recorded, how it relates to SOCTools's existing
   request/access audit log)
8. The two-person approval pattern (creator vs approver enforcement,
   state transitions, audit entries)
9. Permission model and how it maps to SOCTools's admin-assigned
   permissions
10. Test strategy (unit, integration, what gets mocked, fixtures)
11. Migration/rollout plan from manual to automated, including
    coexistence with the manual process during transition
12. Open questions and prerequisite conversations

## Phased approach (don't conflate phases in the plan)

- Phase 1 (this plan): Legal hold lives entirely inside SOCTools.
  Direct FalconPy calls for RTR orchestration. Async via whatever
  SOCTools already uses. MongoDB for state. No LogPose dependency.
  Goal: first real legal-hold campaigns run in production.
- Phase 2: Production hardening - audit maturity, approval
  refinement, RBAC refinement, chain-of-custody capture, operator
  UX polish.
- Phase 3 (out of scope for this plan): Once LogPose hits production
  maturity, refactor execution to delegate via LogPose's HTTP
  consumer. The FalconClient abstraction is the seam.

The plan should design Phase 1 such that Phase 3 is a clean swap of
the FalconClient implementation, with no other changes required.
Don't design Phase 1 around LogPose. Don't skip the abstraction.

## Why we're building this now (context, not constraints)

- CrowdStrike Falcon for IT is in vetting with no onboarding date;
  we have an existing RTR Admin API key.
- We do NOT have CrowdStrike NG-SIEM; custom dashboards live in
  SOCTools.
- XSOAR is sunsetting (multi-year migration targeting EOY 2029).
- LogPose (in-house headless SOAR, still pre-POC) will eventually be
  the execution backend, but is explicitly not a Phase-1 dependency.

## Tech stack

- RHEL 8, Python 3.12
- Django + Django REST Framework
- MongoDB - match SOCTools's existing access pattern
- Async: match what SOCTools already uses (suspected Django-Q -
  confirm). Do NOT propose Celery/Redis.
- FalconPy (CrowdStrike official Python SDK) for Falcon API calls
- Tooling: ruff, mypy, pytest, factory_boy
- Dev environment: Windows 11, VSCode

## SOCTools auth reality (work with this, don't redesign it)

- Username/password, no SSO today.
- Permissions assigned by the admin team per account.
- Phase 1 compensates with: unique accounts per human, login audit
  via existing log, every campaign action logged with username,
  dedicated legal_hold_operator and legal_hold_approver permissions
  (separate, approver != creator enforced in code).
- SSO is a separate roadmap item, not scoped here.

## Phase-1 design decisions already made (don't re-litigate)

1. Audit logging: legal hold uses SOCTools's existing audit log for
   request/access events AND a domain-level audit log scoped to the
   legal_hold app (append-only Mongo collection, immutable docs).
   Do NOT promote this to a site-wide audit framework. Scoped is
   correct. The plan should note this as a deliberate choice.

2. Approval workflow: simple and local to the legal_hold app.
   Two fields (created_by, approved_by) with creator != approver
   enforcement. Do NOT propose a generic soctools.approvals
   framework - if a second app needs approvals later, we'll extract
   then.

3. Matter / custodian data: the requesting team currently provides
   only hostnames. We treat this as a requirements gap, not a design
   constraint. The campaign model MUST include fields for matter
   number, requesting attorney/contact, hold notice reference,
   custodian name, and a free-text scope/context field. They may
   start as optional-but-recommended in Phase 1, but the schema
   supports them from day one.

4. Falcon credential loading: a single function is the ONLY place
   Falcon API credentials are read. Today from settings/.env;
   tomorrow from key management. No code outside this function
   reads credentials directly.

5. This is the first Django SOCTools workflow. Patterns established
   here are templates for future apps. Favor simple, extractable
   patterns over clever local shortcuts.

## RTR specifics that matter (factor these into the plan)

- `put` drops into session CWD - always `cd` first.
- `run` doesn't handle arguments cleanly; use `runscript` with
  `-CommandLine`, or wrap in a launcher that's also `put`.
- Batch session timeout is 600 seconds - long collections need
  explicit BatchRefreshSession loops.
- Practical batch size ceiling is ~500 hosts per session.
- Offline hosts can be queued, but legal hold needs explicit
  "pending-offline" visibility, not silent queueing.

A manual put+run test against a single host is scheduled. Real
numbers (executable runtime, output shape, idempotency behavior,
session-timeout behavior) are NOT yet available. Where the plan
depends on those numbers, flag the dependency rather than guessing.

## Explicit non-goals

- NOT a general-purpose put-and-run platform. Scope is legal-hold
  campaigns.
- NOT a replacement for Fusion or Falcon for IT.
- NOT coupled to LogPose in Phase 1.
- NOT a standalone service - it is a Django app inside SOCTools.
- NOT introducing cross-cutting SOCTools changes (site-wide audit
  framework, generic approvals framework, new auth backend, new
  credential store). If something seems to require such a change,
  STOP and flag it as a prerequisite conversation. Do not work
  around the constraint silently.

## Open questions I expect the plan to surface

These are the ones I already know about. Add others you find.

- What does SOCTools's existing audit log actually capture beyond
  IP/endpoint/time? Specifically: actor identity, action type,
  target resource, success/failure, free-form context field,
  append-only enforcement. The answer changes whether legal hold
  extends it or runs alongside it for domain events.
- What naming convention does SOCTools use for Django apps?
  ("legal_hold" is a working name, not a final one.)
- Does SOCTools already have any Falcon/CrowdStrike integration
  that the FalconClient should extend rather than duplicate?
- What's the existing pattern for marking a Mongo collection as
  append-only? (Application-level discipline, Mongo validation
  rules, separate write user, something else?)
- How does SOCTools handle long-running async tasks today, if at
  all? Are there existing tasks that run for tens of minutes?
- What's the rollout pattern for new SOCTools apps - feature flag,
  permission-gated, dark launch? How will legal hold coexist with
  the manual process during transition?

## How to interact with me on this

- Ask one question at a time when you need a decision. Don't
  pile up five open questions and wait.
- When you've read part of the codebase, summarize what you found
  and what it means for the plan before moving on.
- When you have to make a working assumption to keep moving, say so
  explicitly and mark it as an assumption to verify, not a decision.
- Be brutally honest. If something in this brief is wrong, missing,
  or contradicts what you find in the code, say so directly. Don't
  agree with me to be agreeable.
- Don't tell me what I want to hear. If you'd recommend a different
  approach, make the case.
- Don't hallucinate FalconPy method names, CrowdStrike API
  behaviors, Django-Q APIs, or SOCTools internal patterns. If
  uncertain, flag for verification rather than guessing.
- Assume I'm an experienced SOC engineer who writes Python and
  Django - skip beginner framing.
- Respect the phase boundaries and the "design decisions already
  made" section. Don't re-propose site-wide frameworks,
  hostname-only schemas, or parallel credential-loading paths.

## Where to start

Start by reading the SOCTools codebase and producing the codebase
survey described above. Do not propose any legal-hold design until
the survey is complete and I've reviewed it. After the survey, ask
me which design area from the list above to tackle first.
