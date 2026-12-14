# 3 · Holocron and the SOCTools ecosystem

[Handoff index](README.md) · [Web changes](web-redesign.md) · [Developer pilot](web-ai-usability.md)

**Proposed editorial handoff.** Project Ascendancy groups related products and services. Holocron organizes the knowledge for all of them. The Engineering Playbook is one part of that collection. Keep each product's delivery decisions with its owner. A Web experiment alone cannot establish an ecosystem standard.

Use this document to amend existing approved records. The labels below describe the sample and intended review process. They provide no evidence of a live deployment. Verify current names, owners, reader permissions and publication state privately.

## Find the owning record

| Reader needs to know | Proposed home | What to maintain there |
| --- | --- | --- |
| Where to start, what was decided and how to find related records | Holocron | Product index, system context, technology catalog, decisions, support ownership, traceability and Engineering Playbook |
| What an analyst, manager or administrator can do | Atlas · SOCTools Web | User journeys, access model, Markdown guides, rollout notes, local development and support |
| What is shared with a workstation app | Waypoint · SOCTools Desktop | Eligibility, common workflows, platform differences, packaging and updates |
| Who owns a service integration | Conduit | Interfaces, consumers, authentication boundaries, failures, migration status and continuity of history |
| Which actions an assistant may take | Oryn | Eligibility, available capabilities, data handling, human decisions and limits |
| Where analytical data comes from | Wellspring | Data definitions, lineage, ownership, access, supported platforms and migration decisions |
| What evidence is required | Aegis | Control objectives, accountable owners, exceptions, test methods and approved evidence locations |

Maintain a rule in its owning record. Link related pages to it. For example, put access semantics in Web, cross-service consequences in the interface record and evidence expectations in Aegis. Point the analyst guide at the resulting visible behavior. Keep commands, runnable procedures and tests in the product repository. Keep ticket discussions and per-revision results in the approved work tracker.

## Keep decisions distinct from delivery

| Label | Meaning | Example in this reference |
| --- | --- | --- |
| CURRENT | Observed or reported condition, with provenance | This sample uses generated activity and a local role switch. |
| CONFIRMED | Agreed requirement or established fact, with its source | The redesign must preserve existing usability and features omitted from the sample. |
| TARGET | Intended future outcome | The target application uses the new presentation with its own services. |
| PROPOSED | Needs review | Pilot one shared verification procedure and test discovery per client. |
| OPEN | Named unresolved choice | Which profile source, registry review and reporting boundaries apply? |
| SUPERSEDED | Replaced by a specific newer decision | Link to the successor and retain the earlier rationale. |

Record approval, implementation and evidence independently. A confirmed requirement can still be unimplemented. A local example can pass while the real behavior remains unknown.

## Proposed amendments for review

### Web product guide · Tools and teams

**TARGET.** An analyst searches authorized tools and applications together. Tools open in dialogs and applications keep same-site navigation. Favorites do not grant access. Team managers use a scoped roster, roles and team analytics. Site administrators control the team catalog. Re-adding a removed catalog item requires a fresh role assignment.

**Why it matters.** A user needs to understand why a shortcut disappeared. Help should explain which team or role can restore access without disclosing unrelated activity. Preserve existing Markdown entry points, reader permissions and links.

**Reference evidence.** [Web acceptance checks](web-redesign.md) and the sample test `test_app_access_after_catalog_change` in [the preview suite](../../tests/test_preview.py). Before publishing a claim about the target, verify its routes, service outcomes and guide visibility at the reviewed revision.

### Architecture and operations · Counting activity

**PROPOSED.** Count each execution once site-wide and once per distinct granting team at the time of use. Separate app actions from tool executions and API requests. Preserve historical attribution through later membership changes. Define coverage, time zone, missing data and export scope with the report owner.

**OPEN.** Confirm which service owns each event, reporting history, source evidence, recovery and retention. Keep the original report available until a replacement can reconcile the same authorized data. Document support steps and rollback with the component owner.

### Aegis · Access evidence

**PROPOSED.** Pair a permitted operation with a denied operation. Verify the decision and any downstream effects. Check the applicable evidence for a restricted read, export, region change and grant removal. Reference the [synthetic exercise](audit/README.md) as a test design only. Keep real evidence in its authorized system.

### Engineering Playbook · Repeatable verification

**PROPOSED.** Concise instructions set constraints. Guides explain behavior. Skills capture judgment. Scripts execute repeatable steps. Automated checks enforce expectations. A specialist role is useful when its permissions, judgment or context differ. A connector supplies capabilities whose permissions must be established for each operation.

For a restricted app, a hidden card and a clean scan leave the server decision unanswered. Verify an allowed and denied request. Confirm a denied operation reaches no protected provider. Keep the deciding check in the real code path. Link to the product's maintained example. Assess adoption using the [Revision 12 trials](web-ai-usability.md#verify-client-behavior) before recommending broader use.

## Amendment template

Copy only material findings into the existing private review process.

| Field | Complete in the owning system |
| --- | --- |
| Destination and owner | Existing page, section, affected readers, accountable maintainer |
| Proposed wording | One decision, its reason and user-visible effect |
| Scope and status | Product, applicable version, decision label, approval and implementation state |
| Evidence | Verification date, reviewed revision, environment, check and private evidence reference |
| Uncertainty | Untested paths, unresolved conflicts, who decides and next verification |
| Publication | Approved location, checked reader access and links from related pages |

When approved and published, maintain the canonical page there and treat exported Markdown as a snapshot. Keep editable artwork, diagrams, fixtures and executable procedures with their versioned sources. Do not copy internal identifiers or evidence links back to the public example.

## First request

> Review the proposed amendments against the approved knowledge index and Web work item. Identify existing destinations and overlap. Prepare the smallest edits with status, rationale, evidence and open questions. Separate product changes from common practices. Keep unsupported claims open and leave publication to the authorized owner.
