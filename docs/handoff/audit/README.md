# Audit verification · Synthetic examples

[Web handoff](../web-redesign.md) · [Registry fixture](registry.jsonl) · [Expected scenarios](expected.jsonl) · [Captured examples](events.jsonl)

This independent exercise checks 18 fictional records against a separate plan. The three registry entries are specific to the exercise. They do not represent the 52-item UI catalog. Use the kit offline, outside request handling. Never supply real data or credentials. A passing fixture cannot establish operational coverage, policy approval or compliance.

## Run locally

Use Python 3.13 with its standard library from this directory.

```sh
python -B test_contract.py
python -B check_events.py events.jsonl expected.jsonl
```

[The tests](test_contract.py) cover acceptance and rejection cases. [The checker](check_events.py) reads the adjacent registry and validates field types, permitted fields, outcome semantics, event and occurrence uniqueness, bindings to approved operations in the fixture and reconciliation against the expected multiset. It limits each file to 25,000 records and each line to 8,192 bytes. Exit codes are 0 for a match, 1 for rejected data or mismatch and 2 for usage or file errors.

| Records | What to inspect |
| --- | --- |
| 1–4 | Three distinct requests and one tool execution share a correlation reference. Keep individual request and execution identities. |
| 5–8 | A protected read, app action, denial and failed execution exercise different event kinds. An attempt need not be an execution. |
| 9–13 | An unauthenticated request, timeout, administrative action, audit read and denied export exercise outcome and evidence boundaries. |
| 14–16 | Personal client denial, delegated success and input validation failure distinguish authentication, permission and validation. |
| 17–18 | A manager updates another member's region. A self-edit is denied. The failed change must not claim committed values. |

## Proposed verification plan for a target application

**Define the contract before collecting the test evidence.** Record the owner, release, registered operations, sensitivity, classification, permitted data types, handling revision, approved destinations, retention decision and expected events for each test. Keep operational diagnostics distinct from accountability evidence. Use an independently prepared test plan. Deriving expected outcomes from the actual output would hide omissions.

| Decision | Proposed evidence or acceptance check |
| --- | --- |
| Invocation and outcome | Stable event, request, correlation, execution or action references as applicable. Record UTC time, component, operation, release, resource reference, result, controlled reason and duration. Verify retry, timeout, validation, denial and success separately. |
| Identity | Distinguish the initiating person, calling client or workload and effective actor. Record an authentication method category, authentication result, authorization decision and policy reference. Do not fabricate a verified identity for an unknown caller. |
| Data handling | Use approved metadata only. Exclude submitted values, full bodies, tokens, cookies, keys, headers, raw paths with parameters, payment data and unreviewed error text. Test synthetic markers in success, failure, trace, export and retry paths. |
| Source | Use approved source references. In an authorized test environment, reconcile trusted edge, application and collector evidence. Keep observed peer and attributed source distinct. An unresolved path should remain unknown. Sharing an address does not merge identities. |
| Access changes | Verify the actor and target, relevant team, operation and outcome. Keep only approved reference changes. Test catalog removal, additive grants, last-manager and last-admin boundaries, regional changes, offboarding and restoration. Verify persisted state independently. |
| Review and export | Check current scope at request and retrieval. Reconcile filtered rows and fields for CSV and Excel, including pagination and spreadsheet-safe values. Verify denied access, reads, exports and expiry. Exclude raw network addresses and secrets. |
| Recovery | Agree on expected behavior when collection is delayed or unavailable. Test restart, recovery, duplicates, alerting, preservation of event-time policy, retention retrieval and measured overhead in an approved environment. |

For identity design, inventory interactive sign-in, delegated personal clients and machine identities separately. Confirm the authorized token profile and lifecycle with the identity owner. Treat token format, authorization and revocation as separate decisions. Exercise expiry and revocation with approved test identities. Keep key issuance and secret delivery outside report and profile reads.

## Keep evidence private

Reconcile the synthetic plan to the approved test capture by kind, operation and reference. Check that a denial produced no disallowed downstream action. Compare stored changes, actor scope, timestamps and delivery separately from schema validation. Record the revision, checks, gaps, owner, decision and remediation in the approved system. This public fixture cannot prove what a real provider, collector, gateway or identity system did.
