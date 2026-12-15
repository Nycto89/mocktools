# Atlas · Implementation handoffs

**[Engineering handoff](engineering.md)** · [Architecture and file map](engineering.md#architecture) · [27 acceptance checks](acceptance.md) · [Blank review record](review-record.md)

Use this repository as a visual and behavioral reference alongside the application you maintain. Keep their Git histories and working directories separate. The public documents describe a fictional sample and proposed work. Record the actual implementation, approvals and evidence privately.

[Run the sample](../../README.md#run-the-preview) · [Visual guide](SOCTools-Web-Design-Guide.pdf) · [Analyst and manager](videos/SOCTools-Analyst-Manager-2min-1080p.mp4) · [Administrator](videos/SOCTools-Admin-2min-1080p.mp4)

For all three handoffs, use the [design standards](../../DESIGN.md) and [interaction guide](../design/patterns.md) to distinguish shared conventions from Atlas details. Open [the interactive reference](../design/index.html) locally to check the examples in both themes.

## What to do first

1. **Start with the baseline.** In the target checkout, identify the current revision and any local work. Trace one common tool launch, a denied request and one in-site app. Record existing behavior, timings, permissions and tests. Capture the unassisted client trials before editing any guidance.
2. **Separate the changes.** Give developer guidance its own scope. Port one complete user journey under a separate assignment. The guidance pilot can proceed alongside design review. An unresolved client trial need not delay checking the UI.
3. **Record what changed.** Update the relevant product and architecture records as decisions are verified. Keep proposals distinct from deployed behavior. Preserve existing functionality until there is evidence for replacement or an explicit decision to change it.

| Handoff | First useful result | Boundary |
| --- | --- | --- |
| [1 · Web redesign](web-redesign.md) | A user signs in, finds a tool, opens and closes it, then opens an authorized app without losing their place. | Work in the target Web app. Preserve all established behavior, including workflows absent here. |
| [2 · Web AI usability · Revision 12](web-ai-usability.md) | A fresh client finds one real workflow and verifies the relevant success and failure paths with little coaching. | Guidance, procedures and justified helpers only. No application changes under this assignment. |
| [3 · Holocron and the ecosystem](holocron.md) | An owner can review a proposed Web amendment with status, reason, evidence and open decisions. | Update the owning record through the approved process. Leave other products unchanged until separately assessed. |

## Review the design in four minutes

| Film | Where to pause | Compare with the guide |
| --- | --- | --- |
| Analyst and manager | 0:19 dashboard · 0:41 Case Queue · 0:47 profile · 0:59 roles · 1:13 team analytics · 1:25 display controls | Pages 3–12 cover the dashboard, profile, teams and roles. Page 6 covers motion. |
| Administrator | 0:19 overview · 0:31 API activity · 0:46 exports · 0:58 registry · 1:11 team catalog · 1:25 access · 1:32 offboarding · 1:43 audit | Pages 13–24 cover reporting and administration. Page 25 covers the port. |

The films use synthetic records. Use the running preview for interaction details. The [performance worksheet](performance.md), [rendering audit and test steps](rendering/README.md) and [audit examples](audit/README.md) support the redesign. They are separate from the AI pilot.

## First read-only request for a coding assistant

Use the [first review request](engineering.md#first-review) to trace an existing journey and propose one reversible change. If you are running the Revision 12 pilot, capture its unassisted baseline before sharing this request.

Use the target team’s normal ticket and review process once a change is assigned. An imported document cannot authorize access or writes. Keep private drafts, identifiers, real records, screenshots, keys, URLs and test output out of this public repository.
