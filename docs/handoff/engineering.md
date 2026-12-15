# Atlas engineering handoff

**Start here for the Web redesign.** Bring the Atlas presentation into the application people already use. Preserve every working journey, including behavior missing from the preview. Keep the maintained Web repository in charge of identity, permissions, execution, persistence and delivery.

[First review](#first-review) · [Architecture](#architecture) · [Delivery plan](#delivery-plan) · [Acceptance checks](acceptance.md) · [Private review record](review-record.md) · [Design standards](../../DESIGN.md)

| Decision | Starting position | Revisit when |
| --- | --- | --- |
| Product behavior | Inventory the current Web app before changing each surface. Record any deliberate change separately. | The product owner resolves a difference or an existing control requires a correction. |
| Architecture | Keep the existing Python application, browser delivery, loader and cache boundaries. Port a small workflow at a time. | A measured bottleneck or missing capability justifies a separate architectural change. |
| Presentation | Use softly layered tool panels, compact reports, one spacious layout, dark Binary by default and a light gray alternative. | An interaction, contrast, sizing or accessibility check identifies a specific problem. |
| Rendering | Keep Canvas 2D for the globe and SVG for Particles. Prefer WebGL2 for character waves with a larger Canvas fallback. Target 30 FPS. | Check readability, interaction and recovery on the actual delivery path. [See the measurements](performance.md#renderer-decision). |
| Evidence | Record decisions, tests and open risks beside the private work item. | A later build changes behavior, assumptions or delivery conditions. |

## First review

**The first deliverable is a map of one real workflow and a proposed first change.** If you are also evaluating developer guidance, capture the [unassisted client trials](web-ai-usability.md#establish-the-baseline-before-editing) before giving any client this detailed request.

In a fresh session with an approved internal coding assistant, provide the two checkout locations and the assigned work item. Use this request.

> Work read-only. Identify the reference and target roots, revisions, local changes and applicable instructions. Read the engineering handoff and its linked acceptance checks. Keep the reference separate. In the target, trace sign-in through Tools, a search with no matches and recovery, one common modal tool, one same-site app and a denied operation. Include a manager who is an ordinary member elsewhere and an admin landing on the reporting surface.
>
> For each path, cite the actual route, template or client entry, access decision, service, persistence or provider boundary, help, events and test assertions. Find the existing lazy loader and caches. Explain what happens when access changes after a warm load. Identify any sensitive request values that could reach logging by field category only. Never reproduce data or secrets.
>
> Return a short table of observed behavior, required parity, intended changes, missing evidence and owners. Challenge the rendering decision with evidence if warranted. Recommend the smallest reversible first change, a success case, a denial with no protected side effect, and how to back it out. Make no edits, installations, external writes, deliveries or calls to live services. Mark unknowns explicitly.

Capture the result in the [review record](review-record.md) in the approved private tracker. When the internal code changes, give the next reviewer the current work item, both revisions and the last verified result. They can repeat the checks without access to the original design conversation.

### Keep a stable reference

The original handoff is pinned at `4ac15523321ffa5de522074b840baa6b20e04514`. Its code, tests and visual examples correspond to `8d92a60945702ff74d8a08f31ea2cdf8765861f7`. Keep the **documentation revision** too. Checking out the earlier commit alone would hide this guide.

The subsequent [remote comparison](performance.md#remote-comparison) adds opt-in drawing behavior to the local profiler. For that revision, the `static` and `tests` object prefixes are `2282c680f3e3` and `f748275b9fc1` respectively. The other six entries below still match. Keep comparison results separate from approval of the default design.

The [optimized login globe](performance.md#login-globe-cost) builds on `858104a`. Its object prefixes are `5b57b9eb2497` for `static`, `077934250546` for `templates` and `8b02904f0c0b` for `tests`. The other five entries below still match. Port the login scripts together, including the new [sphere module](../../static/soctools_login/sphere.js) and its [preload](../../templates/accounts/_geography.html). Include the module in any static asset allowlist. The original handoff remains available for comparison.

The [character waves and Wireframe update](performance.md#renderer-decision) builds on `737f95a`. Its object prefixes are `a82649b7191f` for `static` and `46420409c714` for `tests`. Keep `077934250546` for `templates` and the remaining five entries below. Deploy [glyph-batch.js](../../static/dashboard/glyph-batch.js) beside [tweaks.js](../../static/dashboard/tweaks.js) and include it in static asset rules. Validate context loss and the larger Canvas fallback. Flow and Steady belong to the local comparison only.

1. In the reference checkout, run the read-only commands below. Record the full handoff revision and any local changes. In a shallow clone, the parent may be unavailable. Compare the committed content IDs below without fetching history.
2. Keep a reviewed copy of the reference in an approved internal location before relying on future remote availability. Keep its files and Git history separate from the maintained Web repository. Keep internal edits, code reviews, evidence and identifiers in authorized internal systems.
3. In the maintained repository, record its own root, revision, branch and changes. Implement on its normal development branch or assigned feature branch. After divergence, resolve differences against tested behavior and decisions in that repository. Review future reference changes individually.

```powershell
git rev-parse --show-toplevel
git rev-parse HEAD
git status --short --branch
git ls-tree HEAD -- manage.py mocktools static templates tests docs/preview pyproject.toml requirements-preview.txt
```

The short object IDs below identify the committed reference files and directories. A difference calls for inspection. Check local modifications separately with `git status`.

| Path | Object prefix | Path | Object prefix |
| --- | --- | --- | --- |
| `manage.py` | `986da336b28e` | `mocktools` | `e1b82d753ece` |
| `static` | `31e0385392c8` | `templates` | `0fe216d4a380` |
| `tests` | `ab4d5b842c5e` | `docs/preview` | `16bdf5761fe4` |
| `pyproject.toml` | `57a54a734742` | `requirements-preview.txt` | `6c71d33ced3a` |

## Architecture

Trace one operation from the interface to the component that makes each decision. The diagram shows responsibilities to find in the target. Several may live in one process.

```mermaid
flowchart LR
    U["Browser"] --> W["Web route and session"]
    I["Identity provider"] --> W
    W --> A["Current access and registry"]
    A -->|allowed| S["Tool, app or API service"]
    A -->|denied| D["Safe response"]
    S --> P["Approved provider or store"]
    A --> E["Decision and activity events"]
    S --> E
    E --> R["Scoped reports and exports"]
    W -->|authorize each read| R
```

| Reference entry point | What it demonstrates | What to locate or retain internally |
| --- | --- | --- |
| [Login](../../templates/accounts/soctools_login.html), [shell](../../templates/base.html), [routes](../../mocktools/preview_urls.py) | Layout, sample identity, page selection and navigation | Real sign-on callback, identity mapping, session expiry, blocked-account check and role-based landing |
| [Catalog](../../mocktools/preview_catalog.py), [cards](../../templates/preview/tools.html), [interaction code](../../static/preview/tools.js) | Grant paths, grouped search, local paging, dialog templates and app links | Stable registry IDs, authorized search terms, existing lazy loading, real execution checks and results |
| [Sample state](../../mocktools/preview_state.py), [teams](../../static/preview/teams.js), [profiles](../../static/preview/profiles.js) | Permission examples, version conflicts and updates in one temporary workspace | Durable writes, transaction boundaries, immediate revocation, cache invalidation and cross-instance consistency |
| [Report loader](../../static/preview/load-report.js), [history](../../mocktools/preview_history.py), [exports](../../static/preview/xlsx.js) | Generated history, filters, counts and local sample files | Authorized queries, trusted identities, event-time scope, controlled exports, audit delivery and history retention |
| [Manager guide](../preview/team-manager.md), [guide loader](../../mocktools/preview_urls.py) | A small headings-and-paragraphs example | Existing Markdown renderer, source locations, navigation, attachments, anchors and reader permissions |
| [Globe](../../static/soctools_login/soctools.js), [ocean](../../static/dashboard/tweaks.js), [clock](../../static/dashboard/motion.js) | Local artwork, settings and decorative frame pacing | Static fingerprinting and import resolution, script policy, existing event lifecycle and usable controls if artwork fails |

**Keep out of deployed builds.** Exclude the preview settings and URL mounts, demo identity selector, sample cookie and state endpoint, generated people and events, trial scripts, local profiler, synthetic exports, screenshots, films and review documents. Preserve applicable [asset licenses and credits](../soctools_login/THIRD-PARTY-NOTICES.txt) when reusing artwork, fonts or libraries. Keep the target's own dependency lock and delivery process.

## Delivery plan

### First implementation assignment

Once assigned, use the team's normal mechanism for a reversible view change. Pick an existing high-use, low-impact tool with a known failure case and one app with an independently testable permission. Name the real choices in the private record. JSON Formatter and Case Queue are the sample counterparts.

1. **Capture existing behavior.** Record keyboard entry, search results, favorites, dialog size, app URL, success and denied outcomes, event counts and help. Measure cold and warm launch. Add a test for clearing a search that returns zero matches. Capture any existing defect before fixing it.
2. **Change the smallest working surface.** Apply the theme and shell to the existing route. Render the existing authorized catalog through the new card layout. Retain stable IDs, event handlers, form semantics, validation and error handling. Keep the existing loader and the app's ordinary same-site link.
3. **Exercise the entire path.** Open, cancel, reopen, submit once and review the result. Verify keyboard focus after dismissal. In an approved test fixture, revoke one grant between opening and submitting. Check the fresh server decision, resulting activity and absence of a disallowed provider action. Cover the app bookmark too.
4. **Review before extending.** Compare both interfaces using the same test role, data and viewport. Explain every difference. Test switching the presentation back while the updated permissions remain in force. Record the revision, outcome and remaining risk.

For the first implementation review, attach evidence for [W01 and W03–W08](acceptance.md#entry-and-launch) for the two selected entries, the [A03 access change](acceptance.md#people-and-access) and [D03–D04 timing and recovery](acceptance.md#release-and-recovery). Record which cases remain unverified for the rest of the registry. Show an authorized launch, a server denial, the restored view and the gaps still to close.

### Sequence and release evidence

| Stage | Deliverable | Evidence before extending coverage | Backout |
| --- | --- | --- | --- |
| 0 · Inventory | Target paths, role map, registry coverage and comparison baseline | Unmapped items have an owner. Probe existing access, loader, cache and logging behavior. | Inspection only |
| 1 · Shell and first journey | Sign-on presentation and a working analyst journey using existing services | [Entry and launch](acceptance.md#entry-and-launch), keyboard return, permission change and matched timings | Restore previous templates and their matching asset manifest |
| 2 · Catalog | Remaining tools, apps, favorites, categories and help | Every registered entry accounted for. Exercise all modal sizes, heavier loaders and exceptions. | Restore prior catalog rendering for affected entries |
| 3 · People | Membership, roles, scoped profiles, administration and lifecycle | [Access checks](acceptance.md#people-and-access) on overlapping teams, concurrent edits and multiple instances | Restore the previous view. Keep revocations and account blocks in effect. |
| 4 · Reporting | Analytics, logs, registry review and certificate health | [Reporting checks](acceptance.md#reporting-and-evidence) reconciled with approved test events, including export scope and denial | Keep the existing authorized report available and suspend any unsafe export |
| 5 · Rollout | Reviewed build on representative desktops, followed by broader release | [Release checks](acceptance.md#release-and-recovery), [direct and remote viewing](performance.md#remote-comparison), build identity, support owner and a rehearsed rollback | Pause expansion, restore the last compatible presentation and verify both success and denial again |

Scope the change to the smallest affected cohort the existing release system supports. Compare failures, interactions and support reports with the baseline before widening. Agree on timing limits and the person making the release decision in advance. An authorization leak, revived grant, untrusted export or sensitive value in evidence warrants stopping the affected path and following the internal incident process. Keep durable data repairs and policy changes separate from a visual rollback.

## Decisions that belong to the target team

| Owner to identify | Decision and consequence |
| --- | --- |
| Product and Web | Which existing routes, legacy exceptions, shortcuts and help must survive? Where Analytics is new, preserve the current authorized admin destination until its replacement is ready. |
| Identity and access | Confirm the trusted region source and override precedence. The requested `ALL` default grants broad regional visibility. Review the missing-claim case before activating it. Resolve simultaneous manager and admin changes. |
| API owner | Inventory interactive sign-in, personal clients and machine identities separately. Establish actual key lifetime, rotation and revocation. JWT support alone does not decide which client flow to use. Keep any authentication migration separate. |
| Security, privacy and audit | Approve classification, sensitivity, permitted fields, source attribution, retention, access to evidence, incident response and behavior during collection failure. Verify the applicable personal and payment data obligations privately. |
| Reporting and integration | Confirm date boundaries, team attribution, reconciliation and ownership of historical events before retiring an API usage report or moving it to another service. |
| Platform and accessibility | Establish supported browsers, reduced-motion behavior on Login, cold and warm budgets, expected simultaneous sessions and the deployed-build verification plan. |

## Related assignments

- [Web redesign](web-redesign.md) owns the user journeys. Use the [visual standard](../../DESIGN.md), [interaction states](../design/patterns.md), [interactive examples](../design/index.html) and [screen guide](SOCTools-Web-Design-Guide.pdf) during review. The two [walkthroughs](README.md#review-the-design-in-four-minutes) show an illustrative flow.
- [AI usability, Revision 12](web-ai-usability.md) owns the guidance pilot. Measure discovery independently in the three clients. Keep application changes in the Web assignment. Record one scoped logging follow-up from a verified trace.
- [Holocron](holocron.md) owns the proposed knowledge amendments. Record requirement, implementation, evidence and approval separately. Send verified product rules to the product owner and proposed cross-product practices to their respective reviewers.

For each handover, leave the target revision, last verification, open decisions and next safe action in the [private review record](review-record.md). Another engineer or client should be able to resume with the checkout and work item alone.
