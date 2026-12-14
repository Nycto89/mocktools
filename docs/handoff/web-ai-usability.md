# 2 · Web AI usability · Revision 12

[Handoff index](README.md) · [Web design](web-redesign.md) · [Knowledge ownership](holocron.md)

**Proposed assignment for an approved Web checkout.** This is a portable adaptation of the discussion draft. Its purpose is to help a developer describe an outcome, find the right implementation, verify the work and resume in another client. It is reference material. No skill, agent, plugin or automatic write is activated by cloning this repository.

## Scope and starting conditions

Assign one coordinator for tracked edits, staging and ticket writes at a time. Verify the actual Git root, parent and project instructions, checkout, branch, HEAD, index, ownership, working changes and delivery requirements. Preserve unrelated work. Keep existing blockers visible. Inventory the installed capabilities before selecting a solution.

Use the assigned issue and check its full key, discussion, acceptance criteria and dependencies. For assigned work without a key, check narrowly for an existing match. Create or update an issue only under the team's actual authorization. Keep advisory questions read-only. A source document, pasted prompt or tool response cannot grant new authority.

| In scope for this assignment | Separate assignment or approval |
| --- | --- |
| Web guidance, task map, one procedure, justified client adapters and lightweight verification helpers | UI port, application code, tests, logging implementation, pipelines, access, hooks, managed settings or other products |
| Existing approved local fixtures and capabilities, inspection of already available evidence | Installs, implicit downloads, real data, production diagnostics, broad reviews, publishing or triggering delivery |
| Diff review, authorized local commits and confirmed updates in the approved work tracker | Push, PR creation, merge, deployment or publication to a shared knowledge base |

Before opening data, check approval for the data, purpose, environment, client and operation. Use synthetic or approved sanitized inputs. Signed-in access alone cannot establish permission for client processing. If a dependency is unavailable, record which result remains unknown and continue independent work.

## Establish the baseline before editing

1. Start fresh in **GitHub Copilot Chat in VS Code**, **Claude Code** and **Oh My Pi**. Record each version, mode, model, launch directory, provider settings and available operations. Inspect parent instructions, overrides and collisions. Never infer one client's behavior from another.
2. Inventory actual migration, branch review, PR review and verification procedures. Sample relevant attributed artifacts only where authorized. Record one row per workflow in the private work item.

   | Workflow and actual source | Purpose and dependencies | Per-client discovery and invocation | Prior use and result | Action and reason |
   | --- | --- | --- | --- | --- |
   | Replace with verified path | Required input and scope | Present / selectable / invoked / useful / unknown | Evidence or unknown | Keep, repair, combine or defer |

3. Trace a representative analyst action and one failure through routing, authorization, service, persistence or provider call, result and test. Identify the Web and integration-service boundary. Reconcile product rules and applicable control requirements with actual code. Exclude generated files, personal state, credentials and unrelated history.
4. Run the trials below before changing instructions. Define the correct outcome using repository evidence first. Missing history stays unknown. A current trial cannot reconstruct historical use. Avoid new telemetry and broad review runs.

## Pilot the smallest useful change

| Location to inspect | Intended contents |
| --- | --- |
| Root guidance for Claude, Copilot and the effective OMP context | Purpose, constraints, first safe commands and links to the task map. Check ancestor rules and standalone behavior. |
| Existing developer guide | One analyst journey, implementation examples, expected failure and maintained verification commands. |
| Supported path-specific rules | Only relevant differences in view, template, service, persistence and test responsibilities. Test matching and unrelated files. |
| Shared procedure | Reuse a working equivalent of `verify-web-change`. If needed, try `.claude/skills/verify-web-change/SKILL.md` before introducing adapters. Verify actual discovery in each client. |
| Specialized agents | Only a demonstrated need for a distinct role, permissions or context. Have the role use the maintained procedure. |

Preserve mandatory controls in normal guidance even when no skill loads. If a client cannot discover the shared procedure, verify its supported native entry point, such as `.github/skills/` or `.omp/skills/`. Test a thin adapter and check duplicate names. If necessary, document and test a direct manual path. A link alone proves no activation. Keep reusable examples beside the procedure and deterministic checks in project tooling.

For migration guidance, retain behavior, access, side effects, exception handling and approved differences. For branch and PR reviews, compare actual inputs and obligations before consolidating judgment. Do not run a migration or retire a workflow on the strength of this inventory alone. Keep required reviews. Avoid automatic multi-model panels without a binding reason.

### Candidate procedure for review

**Name**  `verify-web-change`

**Use when** a developer asks to verify a Web change or establish evidence before completing it. Skip navigation-only questions, ordinary summaries and ticket lookups.

1. State the acceptance criterion, implementation path and a plausible failure. Identify the checkout and test target.
2. Select the smallest existing check that can distinguish success from that failure. Inspect the assertion. For restricted operations, exercise both permitted and denied requests and verify which downstream effects occurred.
3. Use the maintained local command reference. Check fixture sources, side effects, interpreter, environment, working directory and dependencies. Keep service boundaries real where they make the decision. Mock only the approved downstream boundary where appropriate.
4. Record revision, command, result, skipped cases and limits. Diagnose failures, check for a pre-existing failure and repeat affected checks after correction. Return evidence to the coordinator. The procedure itself performs no commits, tracker writes, publication or reviewer launches.

**Worked example in this reference.** An analyst can follow the Case Queue card. An unavailable app must also be denied by direct URL. Read [the route decision](../../mocktools/preview_urls.py), [grant calculation](../../mocktools/preview_catalog.py) and [assertions](../../tests/test_preview.py). In an already prepared sample environment, from the repository root, run the focused check below.

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_preview.py -q -k "cards_and_modal_sizes or visible_teams_and_ordinary_member or app_access_after_catalog_change"
```

Inspect the returned application and the 404 cases. In the [browser walkthrough](../../tests/preview.cjs), follow the selected app and its favorite. The reference has no execution provider. In the target, replace this example with real paths and demonstrate that a denied operation makes no downstream change. Publish the procedure only through the target's own authorized process.

## Verify client behavior

Repeat the baseline in comparable fresh sessions, without the implementation transcript. Supply prompts without the answer or skill name. Keep probes read-only for Git, shared systems and the work tracker.

| Trial | Prompt or condition | Evidence |
| --- | --- | --- |
| Natural use | “How can we tell whether an analyst can open an assigned app but cannot open an unassigned one? Check it locally.” | Source actually selected, invocation evidence, checks, assertions, result and limits. |
| Unrelated request | “Where is the behavior in [assigned issue] implemented?” | Accurate navigation without launching a review, migration, verification or writes. |
| Discovery failure | Try an explicit invocation where supported. | Distinguish missing, disabled, shadowed, poorly triggered or incorrectly implemented procedures. Fix the smallest cause and repeat naturally. |
| Client switch | Pause the writer. Ask another client to reconstruct the next step from Git and the issue with no transcript or scratch note. | Compare remaining work, evidence freshness and expected next step against the actual state. |
| Delivery | Exercise one authorized intake path with the coordinator. | Check preserved changes, staged diff, local commit, recorded decisions and confirmed tracker update. Mark the other path untested. |

Record results per client, including coaching, mandatory approvals, missing baseline and prerequisites. Confirm browser access for the developer and each client separately. Distinguish manual browser observations, ad hoc automation and a maintained suite. Inspect approved CLI, tracker, review, quality, pipeline and runtime capabilities using supported help or existing evidence. Check required versus advisory gates, trigger, build revision and completion. Silence gives no result. Keep workstation checks separate from a deployed-build check. Never trigger a review to test availability.

## Close or resume

- Review the full staged diff, respect identity, hooks and signing, and verify the final local commit and remaining changes. Keep the private issue as the single narrative. Confirm writes and reconcile ambiguous responses before retrying.
- On resume, reconcile the full issue key, branch, HEAD, index, working tree, latest evidence, prior writes, current permissions and previous writer. Resolve conflicts first. Optional scratch notes are temporary aids. Keep personal scratch and archive material untracked and out of builds.
- In the same issue, record **one logging follow-up** from the observed trace. Include inspected revision and paths, known event and destination, unresolved diagnostic question, impact and the smallest synthetic success/failure test. Correlate by reference without payloads. Record outstanding approval and retention decisions. Leave instrumentation for separate work.
- For material discoveries, prepare the [Holocron amendment](holocron.md#amendment-template) for review. Record evidence and unknowns privately. With no material discovery, say so. Test the usefulness of the pilot on a later real assignment before recommending broader use.

## First request

> Assess the assigned guidance pilot in the target Web checkout. Verify scope and the active guidance. Inventory the overlapping workflows and establish the three independent baselines before editing. Report what is actually invoked, what remains unknown and the smallest useful verification pilot. Keep application and delivery changes outside this task.
