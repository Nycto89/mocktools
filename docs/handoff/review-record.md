# Web engineering review record

Copy this blank form into an approved private work item for each change. Link to restricted evidence there. Keep completed records, real identifiers, logs and screenshots out of the public reference. Use synthetic fixtures for examples. A blank or untested result is **unverified**.

[Engineering handoff](engineering.md) · [Acceptance checks](acceptance.md) · [Performance review](performance.md)

## Scope and revisions

| Record | Fill in privately |
| --- | --- |
| Work item, owner, reviewer and date | |
| Assigned workflow and acceptance IDs | |
| Reference documentation revision and local changes | |
| Reference runtime | `8d92a60` · confirm [object IDs](engineering.md#keep-a-stable-reference) |
| Target repository, branch, starting revision and pending edits | |
| Candidate revision, deployed build and asset manifest | |
| Approved change, behavior to preserve and explicit exclusions | |
| Unknowns, owner of each decision and review date | |

## Map the existing implementation

Repeat for each registry entry. Include exceptions, unavailable entries and direct links. Reconcile all entries against the current registry before declaring coverage.

| Item or boundary | Evidence in target code and tests |
| --- | --- |
| Stable ID, owner, tool and modal size or in-site app route | |
| Display name, description, category, aliases, favorites and help | |
| Page, component and keyboard entry points | |
| Identity, grant paths and authoritative access checks | |
| Service, persistence, downstream call and failure behavior | |
| Classification, sensitivity, approved event fields and exclusions | |
| First load, cancellation, repeat open and retry | |
| Cache owner, key, scope, lifetime and invalidation across instances | |
| Type checking, workers and end-to-end timings in use | |

Distinguish reported behavior from inspected code and measured behavior. Link each claim to a revision and path, test assertion or approved measurement. Record gaps explicitly.

## Verify the change

Use one row per case. Classify intent as preserve, approved change, proposed or open. Record pass, fail, blocked or unverified independently for the candidate and deployed build.

| Check ID and fixture | Intent and baseline | Expected UI and server outcome | Candidate | Deployed | Evidence and owner |
| --- | --- | --- | --- | --- | --- |
| Authorized success | | | | | |
| Denied request | | | | | |
| Grant removed after warm load | | | | | |
| Failure, retry and recovery | | | | | |
| Previous presentation restored | | | | | |

For each case, reconcile expected and observed provider calls, state changes and event counts. On denial, verify zero protected effects and the expected denial record. Include other tabs, direct links and another instance where relevant. Reference safe test evidence without pasting inputs.

## Measure and decide

Record comparable roles, data scale, viewport, browser, direct or remote session, workload, sample count and units. Measure cold and warm separately. Use percentiles only with enough observations.

| Interaction and condition | Baseline median / P95 | Candidate median / P95 | Agreed limit | Result and evidence |
| --- | --- | --- | --- | --- |
| Sign-in to usable page | | | | |
| Search to visible results | | | | |
| Open to interactive tool or app | | | | |
| Submit to rendered result | | | | |

- **Rendering** — Record frame spacing, long gaps and perceived readability separately. Include Still and moving Binary under matched conditions.
- **Release** — Record unresolved risks, stop conditions, decision, approver, date and rollout owner.
- **Recovery** — Identify the previous compatible presentation, restore procedure and proof that revoked access stayed revoked.
- **Resume** — Leave the last verified revision, precise next action and owner. Link separate [guidance trials](web-ai-usability.md) and [knowledge amendments](holocron.md) if applicable.
