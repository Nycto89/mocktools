"""Verify the local test server cannot change the regular preview."""
from pathlib import Path
from runpy import run_path

from django.contrib.staticfiles import finders

TESTS = Path(__file__).resolve().parent
ROOT = TESTS.parent


def test_candidate_is_an_explicit_profiler_choice(monkeypatch):
    # The script adds the preview root to sys.path when run directly.
    import sys

    monkeypatch.setattr(sys, "path", list(sys.path))
    resources = run_path(str(TESTS / "profile_render.py"))["resources"]
    standard = resources()
    trial = resources(candidate=True)

    assert set(standard) == set(trial)
    assert b"Baseline" in standard["/"][1]
    assert b"Candidate" in trial["/"][1]
    assert b'href="/detail/"' in trial["/"][1]
    assert trial["/detail/"] == standard["/detail/"]
    assert trial["/detail/"][1] == (TESTS / "render_check/detail.html").read_bytes()
    assert b'id="pace"' in trial["/detail/"][1]
    assert "/tests/render_audit/" not in trial
    assert "/static/dashboard/candidate.js" not in trial

    changed = {name for name in trial if name.startswith("/static/") and trial[name] != standard[name]}
    assert changed == {
        "/static/dashboard/motion.js",
        "/static/dashboard/tweaks.js",
        "/static/soctools_login/soctools.js",
    }
    for name in changed:
        file = name.lstrip("/")
        assert trial[name][1] == (TESTS / "render_audit/candidate" / file).read_bytes()
        assert standard[name][1] == (ROOT / file).read_bytes()
        assert Path(finders.find(name.removeprefix("/static/"))).resolve() == ROOT / file
