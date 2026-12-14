"""Check a bounded synthetic audit capture against a proposed SOCTools contract.

Use on isolated integration test output only. No network, telemetry or log writes.
Never import this offline verifier as a live event filter. Failures report fixed
codes without reflecting event content, keys, file names or identifiers.
"""
import json
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

KINDS = {
    "tool.execution": "execution_id",
    "app.action": "action_id",
    "api.request": "request_id",
    "access.denied": None,
    "protected.read": None,
    "protected.export": None,
    "admin.action": None,
    "profile.region_change": "change_id",
    "audit.read": None,
    "audit.export": None,
    "auth.login": None,
    "logging.health": None,
}
REASONS = {
    "success": {"ok"},
    "failure": {"business_error", "invalid_input", "system_error", "unavailable"},
    "denied": {"unauthenticated", "forbidden"},
    "timeout": {"deadline"},
}
REFS = {"event_id", "correlation_id", "component_id", "operation_id",
        "resource_ref", "workload_id", "origin_ref", "handling_ref"}
COMMON = REFS | {"v", "occurred_at", "event_type", "release", "actor_kind",
                 "actor_id", "initiator_id", "origin_kind", "outcome", "reason",
                 "duration_ms"}
# Scenarios compare one row per expected event. Test harnesses set the trusted
# correlation IDs and use a synthetic registry. The fixture is independent of
# timestamps, generated event IDs and variable response durations.
MATCH = ("correlation_id", "event_type", "component_id", "operation_id",
         "resource_ref", "actor_kind", "actor_id", "initiator_id",
         "origin_kind", "origin_ref", "outcome", "reason", "release", "handling_ref")
ID = re.compile(r"[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}")
STAMP = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?Z")
VERSION = re.compile(r"[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}")
MAX_LINES, MAX_LINE = 25000, 8192
# origin_ref points to restricted evidence. The checker never reads an address,
# parses a forwarding header or decides which ingress path is trustworthy.
USER_ORIGINS = ("direct_ip", "ingress_ip", "managed_device")


class Invalid(Exception):
    """Carries only an author-controlled code and an optional line number."""


def require(ok, code):
    if not ok:
        raise Invalid(code)


def reference(v):
    return type(v) is str and ID.fullmatch(v) is not None


def unique_keys(pairs):
    obj = {}
    for k, v in pairs:
        require(k not in obj, "duplicate_key")
        obj[k] = v
    return obj


def invalid_number(_):
    raise Invalid("invalid_number")


def parse(line):
    try:
        row = json.loads(line.decode("utf-8"), object_pairs_hook=unique_keys,
                         parse_constant=invalid_number)
    except (ValueError, RecursionError, UnicodeError, OverflowError):
        raise Invalid("invalid_json") from None
    require(type(row) is dict, "object_required")
    return row


def check_identity(row):
    for key in REFS.intersection(row):
        require(reference(row[key]), "invalid_reference")
    actor, origin = row["actor_kind"], row["origin_kind"]
    require(actor in ("user", "service", "unknown"), "actor_kind")
    require(origin in USER_ORIGINS + ("workload", "unverified"), "origin_kind")
    if actor == "unknown":
        require(row["actor_id"] is None and row["outcome"] == "denied"
                and row["reason"] == "unauthenticated", "unknown_identity")
    else:
        require(reference(row["actor_id"]), "actor_reference")
        require(row["reason"] != "unauthenticated", "actor_reason")
    if row["initiator_id"] is not None:
        require(actor == "service" and reference(row["initiator_id"]), "initiator")
    # Keep incomplete source evidence. A failed attribution check requires
    # investigation and must never cause a live audit record to be discarded.
    if origin == "unverified":
        require(row["outcome"] == "denied", "origin_gap")
    elif actor == "user":
        require(origin in USER_ORIGINS, "origin_gap")
    elif actor == "service":
        require(origin == "workload", "origin_gap")
    else:
        require(origin in ("direct_ip", "ingress_ip"), "origin_gap")


# These two codes and the review references are fictional. In the internal
# test harness supply an independent, approved, versioned registry export.
REGISTRY = Path(__file__).resolve().with_name("registry.jsonl")
REGISTRY_KEYS = {"component_id", "release", "kind", "data_classification",
                 "data_types", "pci_scope", "owner_ref", "review_ref",
                 "handling_ref", "logging_policy", "operations"}
CLASSIFICATIONS = ("example_general", "confidential_pii")
API_MATCH = ("method", "http_status", "auth_method", "authn_result",
             "client_ref", "authz_decision", "policy_ref", "input_validation")
REGION_MATCH = ("team_ref", "editor_role", "self_change", "previous_region_ref",
                "new_region_ref")


def match_fields(row):
    if row.get("event_type") == "api.request":
        return MATCH + API_MATCH
    if row.get("event_type") == "profile.region_change":
        return MATCH + REGION_MATCH
    return MATCH


def approved_registry(path):
    entries, revisions, registered = {}, set(), set()
    with Path(path).open("rb") as stream:
        for n in range(1, MAX_LINES + 2):
            raw = stream.readline(MAX_LINE + 1)
            if not raw:
                break
            require(n <= MAX_LINES and len(raw) <= MAX_LINE, "registry_size")
            item = parse(raw)
            require(item.keys() == REGISTRY_KEYS, "registry_fields")
            for key in ("component_id", "owner_ref", "handling_ref", "review_ref"):
                require(reference(item[key]), "registry_reference")
            require(type(item["release"]) is str and VERSION.fullmatch(item["release"]),
                    "registry_release")
            require(item["kind"] in ("tool", "app", "api"), "registry_kind")
            require(item["data_classification"] in CLASSIFICATIONS, "classification")
            types = item["data_types"]
            require(type(types) is list and
                    all(t in ("pii", "payment_account_data") for t in types)
                    and len(set(types)) == len(types), "data_types")
            # Conservative conventions limited to these synthetic examples.
            require(not types or item["data_classification"] == "confidential_pii",
                    "classification_conflict")
            require(item["pci_scope"] in ("in_scope", "reviewed_out_of_scope"),
                    "scope_review")
            require(item["logging_policy"] == "metadata_only", "logging_policy")
            ops = item["operations"]
            require(type(ops) is list and ops and all(reference(op) for op in ops)
                    and len(set(ops)) == len(ops), "registered_operations")
            component = (item["component_id"], item["release"])
            require(component not in registered and item["handling_ref"] not in revisions,
                    "duplicate_registration")
            registered.add(component)
            revisions.add(item["handling_ref"])
            for op in ops:
                entries[component + (op,)] = (item["handling_ref"], item["kind"])
    require(entries, "empty_registry")
    return entries


def check_registration(row, entries):
    key = (row["component_id"], row["release"], row["operation_id"])
    require(key in entries, "unregistered_operation")
    revision, kind = entries[key]
    require(revision == row["handling_ref"], "wrong_handling_revision")
    required = {"tool.execution": "tool", "app.action": "app", "api.request": "api",
                "profile.region_change": "app"}
    require(required.get(row["event_type"], kind) == kind, "wrong_component_kind")


def check_api(row):
    code, outcome, reason = row["http_status"], row["outcome"], row["reason"]
    require(row["method"] in ("GET", "POST", "PUT", "PATCH", "DELETE",
                              "HEAD", "OPTIONS"), "method")
    require((code is None and outcome in ("timeout", "failure")) or
            (type(code) is int and 200 <= code <= 599), "status")
    method, actor = row["auth_method"], row["actor_kind"]
    decision, validation = row["authz_decision"], row["input_validation"]
    # Unknown credentials cannot establish an actor, client or policy grant.
    if actor == "unknown":
        require(code == 401 and method == "unknown" and row["authn_result"] == "failure"
                and row["client_ref"] is None and row["policy_ref"] is None
                and decision == validation == "not_evaluated", "unverified_client")
        return
    require(row["authn_result"] == "success" and reference(row["client_ref"]),
            "authenticated_client")
    require((actor == "user" and method in ("profile_key", "delegated_token"))
            or (actor == "service" and method == "workload_token"), "caller_method")
    require(reference(row["policy_ref"]), "policy_reference")
    if outcome == "denied":
        require(code == 403 and decision == "deny" and validation == "not_evaluated",
                "access_decision")
        return
    require(decision == "allow", "access_decision")
    if reason == "invalid_input":
        require(code in (400, 422) and validation == "failed", "validation_failure")
        return
    require(validation == "passed", "validation")
    if outcome == "success":
        require(200 <= code < 400, "status_outcome")
    elif outcome == "timeout":
        require(code in (None, 408, 504), "status_outcome")
    elif code is not None:
        require(400 <= code < 600 and code not in (401, 403), "status_outcome")


def check_region(row):
    # In this profile resource_ref is the affected person's opaque user ID.
    # Resolve both IDs from authoritative records before producing an event.
    # Directory edits by a site admin need no team. Team membership edits do.
    valid_context = (reference(row["team_ref"]) or
                     (row["editor_role"] == "site_admin" and row["team_ref"] is None))
    require(row["actor_kind"] == "user" and valid_context, "region_context")
    require(row["editor_role"] in ("manager", "site_admin", "member"), "editor_role")
    require(row["self_change"] is (row["actor_id"] == row["resource_ref"]), "self_change")
    before, after = row["previous_region_ref"], row["new_region_ref"]
    if row["outcome"] == "success":
        can_edit = (row["editor_role"] == "site_admin" or
                    (row["editor_role"] == "manager" and not row["self_change"]))
        require(can_edit, "region_authority")
        require((before is None or reference(before)) and reference(after)
                and before != after, "region_transition")
    else:
        require(before is None and after is None, "uncommitted_region")


def check_semantics(row):
    kind, outcome = row.get("event_type"), row.get("outcome")
    require(type(kind) is str and kind in KINDS, "event_type")
    require(type(outcome) is str and outcome in REASONS, "outcome")
    require(type(row.get("reason")) is str and row["reason"] in REASONS[outcome],
            "reason")
    if kind == "access.denied":
        require(outcome == "denied", "denial_outcome")
    if kind in ("tool.execution", "app.action"):
        require(outcome != "denied" and row["reason"] != "invalid_input",
                "pre_execution_as_usage")
    check_identity(row)
    require(type(row["release"]) is str and VERSION.fullmatch(row["release"]), "release")
    if kind == "api.request":
        check_api(row)
    elif kind == "profile.region_change":
        check_region(row)


def check(row):
    kind = row.get("event_type")
    require(type(kind) is str and kind in KINDS, "event_type")
    occurrence = KINDS[kind]
    keys = COMMON | ({occurrence} if occurrence else set())
    if kind == "api.request":
        keys.update(API_MATCH)
    elif kind == "profile.region_change":
        keys.update(REGION_MATCH)
    require(row.keys() == keys, "field_set")
    require(type(row["v"]) is int and row["v"] == 2, "schema_version")
    stamp = row["occurred_at"]
    require(type(stamp) is str and STAMP.fullmatch(stamp), "utc_timestamp")
    try:
        datetime.fromisoformat(stamp)
    except ValueError:
        raise Invalid("calendar_date") from None
    elapsed = row["duration_ms"]
    require(type(elapsed) is int and 0 <= elapsed <= 2147483647, "duration")
    check_semantics(row)
    if occurrence:
        require(reference(row[occurrence]), "occurrence_id")


def projection(row):
    return tuple(row[k] for k in match_fields(row))


def read_rows(file, expected=False):
    with Path(file).open("rb") as stream:
        for n in range(1, MAX_LINES + 2):
            raw = stream.readline(MAX_LINE + 1)
            if not raw:
                break
            try:
                require(n <= MAX_LINES and len(raw) <= MAX_LINE, "size_limit")
                row = parse(raw)
                if expected:
                    require(row.keys() == set(match_fields(row)), "expected_fields")
                    check_semantics(row)
                else:
                    check(row)
            except Invalid as exc:
                raise Invalid(f"{'scenario' if expected else 'event'} {n} {exc}") from None
            yield row


def verify(capture, scenarios, registry=REGISTRY):
    entries = approved_registry(registry)
    goal = Counter()
    for row in read_rows(scenarios, expected=True):
        check_registration(row, entries)
        goal[projection(row)] += 1
    require(goal, "empty_scenarios")
    observed, seen, occurrences = Counter(), set(), set()
    for row in read_rows(capture):
        check_registration(row, entries)
        require(row["event_id"] not in seen, "duplicate_event")
        seen.add(row["event_id"])
        kind = row["event_type"]
        field = KINDS[kind]
        if field:
            pair = (kind, row[field])
            require(pair not in occurrences, "duplicate_occurrence")
            occurrences.add(pair)
        observed[projection(row)] += 1
    require(observed == goal, "missing_extra_or_misattributed_event")
    return len(seen)


def main(argv):
    if len(argv) != 2:
        print("Usage: python check_events.py events.jsonl expected.jsonl")
        return 2
    try:
        n = verify(*argv)
    except Invalid as exc:
        print("FAIL", exc)
        return 1
    except (OSError, ValueError, OverflowError):
        print("FAIL cannot_read_fixture")
        return 2
    print(f"PASS {n} synthetic events matched. Production compliance is unassessed.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
