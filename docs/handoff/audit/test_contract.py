"""Synthetic checks of the verifier, with no Django or network requirements."""
import contextlib
import copy
import io
import json
import tempfile
import unittest
from pathlib import Path

import check_events as checker


BASE = Path(__file__).resolve().parent
EVENTS = BASE / "events.jsonl"
EXPECTED = BASE / "expected.jsonl"
SENTINEL = "UnapprovedSyntheticMarker"


class ContractTests(unittest.TestCase):
    def setUp(self):
        self.rows = [json.loads(line) for line in EVENTS.read_bytes().splitlines()]
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.capture = Path(work.name) / "synthetic.jsonl"

    def reject(self, rows=None, raw=None, expected=EXPECTED):
        if raw is None:
            raw = b"".join(json.dumps(r).encode() + b"\n" for r in rows)
        self.capture.write_bytes(raw)
        output = io.StringIO()
        with contextlib.redirect_stdout(output), contextlib.redirect_stderr(output):
            result = checker.main([self.capture, expected])
        self.assertEqual(result, 1)
        self.assertTrue(output.getvalue().startswith("FAIL "))
        self.assertNotIn(SENTINEL, output.getvalue())

    def test_reference_and_three_correlated_requests(self):
        self.assertEqual(checker.verify(EVENTS, EXPECTED), 18)
        flow = [r for r in self.rows if r["correlation_id"] == self.rows[0]["correlation_id"]]
        self.assertEqual([r["event_type"] for r in flow],
                         ["api.request"] * 3 + ["tool.execution"])
        self.assertTrue(all(r["initiator_id"] == flow[-1]["actor_id"] for r in flow[:-1]))

    def test_block_unapproved_fields(self):
        for key in ["input","output","payload","pan","cvv","authorization","query",
                    "debug","headers","reason_text","stack","name","raw_ip",SENTINEL]:
            with self.subTest(key=key):
                row = dict(self.rows[0])
                row[key] = {"value":SENTINEL}
                self.reject([row] + self.rows[1:])

    def test_required_fields(self):
        for row in [self.rows[0],self.rows[3],self.rows[5]]:
            for field in row:
                with self.subTest(field=field):
                    altered = dict(row)
                    del altered[field]
                    with self.assertRaises(checker.Invalid):
                        checker.check(altered)

    def test_unsafe_values_and_types(self):
        for field, value in [("release","1.0.0\n"+SENTINEL),("request_id",SENTINEL),
                ("duration_ms",True),("duration_ms",-1),("v",True),
                ("occurred_at","2026-02-30T11:00:00Z"),("occurred_at","2026-05-04"),
                ("actor_id",None),("reason",{"value":SENTINEL}),("http_status",500),
                ("http_status",True),("method","POST "+SENTINEL),("outcome",[]),
                ("resource_ref","00000000-0000-0000-0000-000000000000")]:
            with self.subTest(field=field):
                with self.assertRaises(checker.Invalid):
                    checker.check(dict(self.rows[0], **{field:value}))

    def test_incorrect_identity_or_origin(self):
        for key in ("actor_id","origin_ref","resource_ref","correlation_id","operation_id"):
            with self.subTest(key=key):
                rows = copy.deepcopy(self.rows)
                rows[3][key] = rows[0]["event_id"]
                self.reject(rows)
        with self.assertRaises(checker.Invalid):
            checker.check(dict(self.rows[3],origin_kind="unverified"))

    def test_observed_ip_needs_no_device_id(self):
        row = self.rows[3]
        self.assertEqual(row["origin_kind"], "direct_ip")
        checker.check(row)
        checker.check(dict(row, origin_kind="ingress_ip"))
        # A different claim with the same reference must fail reconciliation.
        for kind in ("managed_device", "ingress_ip"):
            rows = copy.deepcopy(self.rows)
            rows[3]["origin_kind"] = kind
            self.reject(rows)

    def test_unresolved_route_is_an_attribution_gap(self):
        with self.assertRaisesRegex(checker.Invalid, "^origin_gap$"):
            checker.check(dict(self.rows[3], origin_kind="unverified"))
        checker.check(dict(self.rows[6], origin_kind="unverified"))
        for kind in ("pod_ip", "forwarded_header", "workload"):
            with self.assertRaises(checker.Invalid):
                checker.check(dict(self.rows[3], origin_kind=kind))
        with self.assertRaises(checker.Invalid):
            checker.check(dict(self.rows[0], origin_kind="ingress_ip"))

    def test_shared_address_does_not_merge_actors(self):
        first = self.rows[3]
        second_actor = "ae8838b2-494d-4095-afee-bf3ca6a41b2f"
        other = dict(self.rows[7], actor_id=second_actor,
                     origin_ref=first["origin_ref"])
        planned = [json.loads(line) for line in EXPECTED.read_bytes().splitlines()]
        plan = [planned[3], dict(planned[7],actor_id=second_actor,
                                origin_ref=planned[3]["origin_ref"])]
        goal = self.capture.with_name("shared.jsonl")
        goal.write_text("".join(json.dumps(r)+"\n" for r in plan), encoding="utf-8")
        self.capture.write_text("".join(json.dumps(r)+"\n" for r in (first,other)),
                                encoding="utf-8")
        self.assertEqual(checker.verify(self.capture,goal),2)
        self.reject([first,dict(other,actor_id=first["actor_id"])],expected=goal)

    def test_export_excludes_raw_addresses_and_headers(self):
        for changes in ({"origin_ref":"192.0.2.44"}, {"origin_ref":"2001:db8::44"},
                        {"source_ip":"192.0.2.44"}, {"forwarded_for":SENTINEL}):
            with self.assertRaises(checker.Invalid):
                checker.check(dict(self.rows[3], **changes))

    def test_non_execution_is_not_a_run(self):
        for changes in ({"event_type":"tool.open"},
                        {"outcome":"denied","reason":"forbidden"},
                        {"outcome":"failure","reason":"invalid_input"}):
            with self.assertRaises(checker.Invalid):
                checker.check(dict(self.rows[3],**changes))

    def test_registry_needs_a_reviewed_classification_and_policy(self):
        reg = [json.loads(line) for line in checker.REGISTRY.read_bytes().splitlines()]
        target = self.capture.with_name("registry.jsonl")
        for change in ({"data_classification": None}, {"data_classification": SENTINEL},
                       {"data_classification": "example_general"}, {"data_types": ["unknown"]},
                       {"data_types": [[]]}, {"pci_scope": "pending"}, {"owner_ref": None},
                       {"logging_policy": "request_body"}, {"review_ref": None},
                       {"operations": []}, {"kind": "api"}, {"release": "1.0.1"},
                       {"handling_ref": reg[0]["handling_ref"]}, {"payload": SENTINEL}):
            with self.subTest(field=next(iter(change))):
                rows = [reg[0], dict(reg[1], **change), reg[2]]
                target.write_text("".join(json.dumps(r)+"\n" for r in rows), encoding="utf-8")
                with self.assertRaises(checker.Invalid):
                    checker.verify(EVENTS, EXPECTED, target)
        del reg[0]["data_classification"]
        target.write_text(json.dumps(reg[0]), encoding="utf-8")
        with self.assertRaisesRegex(checker.Invalid, "^registry_fields$"):
            checker.approved_registry(target)

    def test_registry_binding_and_unregistered_entry(self):
        for change in ({"handling_ref": self.rows[3]["handling_ref"]},
                       {"operation_id": self.rows[3]["operation_id"]}, {"release": "1.1.0"},
                       {"data_classification": "example_general"}, {"v": 1}):
            with self.subTest(field=next(iter(change))):
                self.reject([dict(self.rows[0], **change)] + self.rows[1:])
        removed = self.capture.with_name("missing.jsonl")
        removed.write_bytes(b"\n".join(checker.REGISTRY.read_bytes().splitlines()[1:]))
        with self.assertRaisesRegex(checker.Invalid, "^unregistered_operation$"):
            checker.verify(EVENTS, EXPECTED, removed)

    def test_authentication_and_authorization_are_distinct(self):
        rejected, forbidden, valid, invalid = [self.rows[i] for i in (8, 13, 14, 15)]
        self.assertEqual([r["http_status"] for r in (rejected, forbidden, valid, invalid)],
                         [401, 403, 200, 422])
        for row, change in ((rejected, {"client_ref": valid["client_ref"]}),
                            (rejected, {"auth_method": "profile_key"}),
                            (rejected, {"authz_decision": "deny"}),
                            (forbidden, {"authz_decision": "allow"}),
                            (forbidden, {"policy_ref": None}),
                            (valid, {"input_validation": "failed"}),
                            (valid, {"authn_result": "failure"}),
                            (valid, {"client_ref": SENTINEL}),
                            (valid, {"auth_method": "workload_token"}),
                            (self.rows[0], {"auth_method": "delegated_token"}),
                            (invalid, {"input_validation": "passed"}),
                            (invalid, {"http_status": 401})):
            with self.subTest(field=next(iter(change))):
                with self.assertRaises(checker.Invalid):
                    checker.check(dict(row, **change))

    def test_client_and_decision_must_match_the_plan(self):
        for change in ({"client_ref": self.rows[13]["client_ref"]},
                       {"policy_ref": self.rows[0]["policy_ref"]},
                       {"auth_method": "profile_key"}, {"http_status": 201},
                       {"method": "GET"}):
            rows = copy.deepcopy(self.rows)
            rows[14].update(change)
            with self.subTest(field=next(iter(change))):
                self.reject(rows)

    def test_no_credentials_or_body_on_any_api_outcome(self):
        for index in (0, 8, 9, 13, 14, 15):
            for key in ("request_body", "response_body", "input_values", "api_key",
                        "token", "jwt", "query_string", "cookie", "raw_claims"):
                with self.subTest(index=index, key=key):
                    rows = copy.deepcopy(self.rows)
                    rows[index][key] = SENTINEL
                    self.reject(rows)

    def test_manager_edit_requires_distinct_actor_and_target(self):
        saved = self.rows[16]
        self.assertEqual(saved["event_type"], "profile.region_change")
        self.assertNotEqual(saved["actor_id"], saved["resource_ref"])
        self.assertIs(saved["self_change"], False)
        for changes in ({"self_change": True}, {"self_change": 0},
                        {"resource_ref": saved["actor_id"]},
                        {"editor_role": "member"}, {"team_ref": None},
                        {"change_id": None}, {"previous_region_ref": SENTINEL},
                        {"new_region_ref": saved["previous_region_ref"]},
                        {"new_region_ref": None}, {"raw_claims": SENTINEL}):
            with self.subTest(field=next(iter(changes))):
                with self.assertRaises(checker.Invalid):
                    checker.check(dict(saved, **changes))
        for key in checker.REGION_MATCH:
            copy_row = dict(saved)
            del copy_row[key]
            with self.assertRaises(checker.Invalid):
                checker.check(copy_row)

    def test_failed_edit_cannot_claim_a_committed_change(self):
        saved, denied = self.rows[16:18]
        failed = dict(saved, outcome="failure", reason="system_error",
                      previous_region_ref=None, new_region_ref=None)
        checker.check(denied)
        checker.check(failed)
        for key in ("previous_region_ref", "new_region_ref"):
            with self.assertRaises(checker.Invalid):
                checker.check(dict(failed, **{key: saved[key]}))
        with self.assertRaises(checker.Invalid):
            checker.check(dict(failed, outcome="success", reason="ok"))
        checker.check(dict(failed, editor_role="member", outcome="denied", reason="forbidden"))

    def test_manager_self_change_denied_even_when_ids_agree(self):
        saved, denied = self.rows[16:18]
        self.assertEqual(denied["outcome"], "denied")
        self.assertEqual(denied["editor_role"], "manager")
        self.assertIs(denied["self_change"], True)
        checker.check(denied)
        with self.assertRaises(checker.Invalid):
            checker.check(dict(saved, resource_ref=saved["actor_id"], self_change=True))
        with self.assertRaises(checker.Invalid):
            checker.check(dict(denied, new_region_ref=saved["new_region_ref"]))

    def test_site_admin_can_override_own_region_or_another_profile(self):
        saved = self.rows[16]
        for team in (None, saved["team_ref"]):
            admin = dict(saved, editor_role="site_admin", team_ref=team)
            checker.check(admin)
            checker.check(dict(admin, resource_ref=saved["actor_id"], self_change=True))
        with self.assertRaises(checker.Invalid):
            checker.check(dict(saved, team_ref=None))

    def test_region_edit_of_another_member_has_distinct_target(self):
        other = self.rows[3]["actor_id"]
        for role in ("manager", "site_admin"):
            item = dict(self.rows[16], resource_ref=other, self_change=False, editor_role=role)
            checker.check(item)
            checker.check(dict(item, previous_region_ref=None))
            with self.assertRaises(checker.Invalid):
                checker.check(dict(item, self_change=True))

    def test_region_evidence_must_match_the_review_plan(self):
        saved = self.rows[16]
        self.reject(self.rows[:16] + self.rows[17:])
        for changes in ({"editor_role": "site_admin"}, {"team_ref": saved["event_id"]},
                        {"actor_id": self.rows[3]["actor_id"], "self_change": False},
                        {"previous_region_ref": saved["new_region_ref"],
                         "new_region_ref": saved["previous_region_ref"]}):
            rows = copy.deepcopy(self.rows)
            rows[16].update(changes)
            self.reject(rows)
        self.reject(self.rows[:17] + [dict(self.rows[17], change_id=saved["change_id"])])

    def test_invalid_json_and_duplicate_keys(self):
        for raw in [b"[]", b"\xff", b"\n",b'{"v":1,"v":1}',b'{"v":NaN}',
                    b"{" + b" " * 9000 + b"}",b"[" * 2000+b"]" * 2000]:
            self.reject(raw=raw)
        self.reject(raw=EVENTS.read_bytes().replace(b'"v":2',b'"v":2,"v":2',1))

    def test_missing_unexpected_or_duplicate(self):
        self.reject(self.rows[:-1])
        self.reject([])
        self.reject(self.rows + self.rows[:1])
        for key in ("event_id","request_id"):
            rows = copy.deepcopy(self.rows)
            rows[1][key] = rows[0][key]
            self.reject(rows)
        rows = copy.deepcopy(self.rows)
        rows[7]["execution_id"] = rows[3]["execution_id"]
        self.reject(rows)

    def test_expected_manifest_is_required_and_independent(self):
        self.reject(self.rows,expected=EVENTS)
        goal = self.capture.with_name("empty.jsonl")
        goal.write_bytes(b"")
        self.reject([],expected=goal)

    def test_invalid_metadata_does_not_leak(self):
        rows = copy.deepcopy(self.rows)
        rows[3]["actor_id"] = SENTINEL
        self.reject(rows)


if __name__ == "__main__":
    unittest.main()
