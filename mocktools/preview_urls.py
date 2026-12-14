"""The integrated demo mounts no production URL, database, OIDC or tool handler."""
import gzip
import json
from functools import lru_cache

from django.conf import settings
from django.http import Http404, HttpResponse
from django.shortcuts import redirect, render
from django.urls import include, path
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_safe

from . import preview_state as demo
from .preview_catalog import (CATALOG, INDEX, MANAGER_ID, NAMES, TEAM_NAMES, access,
                              account_id, grants, manages, member, region)
from .preview_history import OPERATIONS, history


def mode(s):
    person = s["viewer"]
    return "admin" if person in s["admins"] else "manager" if person == MANAGER_ID else "normal"


@never_cache
@require_safe
def login(request):
    key, state = demo.snapshot(request)
    return demo.attach(render(request, "accounts/soctools_login.html",
                              {"preview": True, "admin_view": mode(state) == "admin", "demo_role":mode(state)}), key)


@never_cache
@require_safe
def logout(request):
    key, _ = demo.snapshot(request)
    demo.cache.delete(key)
    response = redirect("accounts:login")
    response.delete_cookie(demo.COOKIE, samesite="Strict")
    return response


@never_cache
@require_safe
def switch_view(request, role):
    result = demo.switch(request, role)
    if not result:
        raise Http404
    key, state = result
    return demo.attach(redirect("soc_admin:index" if mode(state) == "admin" else "dashboard:index"), key)


def favorites(state, n):
    return [i for i in state["favorites"].get(str(n), []) if i in access(state, n)]


def manager_guide():
    """Small Markdown sample. Use the site's own document renderer in Atlas."""
    source = settings.BASE_DIR / "docs" / "preview" / "team-manager.md"
    try:
        blocks = source.read_text(encoding="utf-8-sig").split("\n\n")
    except (OSError, UnicodeError):
        return []
    # Only headings and plain paragraphs. Django escapes both as text.
    sections = []
    for block in blocks:
        text = block.strip()
        if text.startswith("### "):
            sections.append({"heading": text[4:]})
        elif text:
            sections.append({"paragraph": text})
    return sections


def directory(s, data, selected):
    n, admin = s["viewer"], mode(s) == "admin"
    teams = [t for t in s["teams"] if admin or member(t, n)]
    if selected and not any(t["slug"] == selected for t in teams):
        raise Http404
    catalog, people, editable, visible = set(), set(), [], []
    for t in teams:
        people.update(m["id"] for m in t["roster"])
        if admin or manages(t, n):
            editable.append(t["id"])
            visible.append(t)
            catalog.update(t["items"])
        else:
            allowed = grants(t, n)
            catalog.update(allowed)
            visible.append(dict(t, items=list(allowed), roles=[
                dict(r, grants=[i for i in r["grants"] if i in allowed]) for r in t["roles"]]))
    can_manage = bool(editable) or admin
    candidates = [i for i in range(len(NAMES)) if i not in s["blocked"]] if can_manage else []
    people.update(candidates)
    data.update(directory=visible, selected=selected, candidates=candidates,
                nextTeam=s["nextTeam"], nextRole=s["nextRole"],
                people={i: NAMES[i] for i in people}, regions={i: region(i) for i in people},
                overrides={i: s["regions"][str(i)] for i in people if str(i) in s["regions"]},
                catalog=[r.record() for r in CATALOG if admin or r.number in catalog],
                runs={tid: history()[1].get(tid, []) for tid in editable},
                changes=[c for c in s["changes"] if c["target"] in editable or c["team"] in editable])
    return can_manage


def profile_row(s, n, detail=False, scope=None):
    teams = [scope] if scope else s["teams"]
    assigned = []
    for team in teams:
        m = member(team, n)
        if m:
            labels = [r["name"] for r in team["roles"] if r["id"] in m["roles"]]
            role = "Manager" if m["manager"] else ", ".join(labels) or "Member"
            assigned.append([team["id"], role])
    override = s["regions"].get(str(n), {})
    value = region(n)
    events = history()[2][n]
    if scope:
        index = int(scope["id"].split("-")[1]) - 1
        events = [e for e in events if index in e["teams"]]
    else:
        edits = [dict(id="DEMO-" + str(c["serial"]), kind="Account" if c["actor"] == n else "Access",
                      text=c["action"], item=None, outcome="Success", day=179,
                      second=min(86399, 86000 + c["serial"]), teams=[]) for c in s["changes"]
                 if c["actor"] == n or c["target"] == account_id(n)]
        events = edits + events
    row = dict(i=n, id=account_id(n), name=NAMES[n], teams=assigned, grants=access(s, n, scope),
               events=events if detail else events[:1], region=override.get("value", value))
    if not scope:
        key = s["keys"].get(str(n), "")
        row.update(admin=n in s["admins"], offboarded=n in s["blocked"], display=s["names"].get(str(n), ""),
                   override=override.get("value"), overrideSource=override.get("source"),
                   regionSource=override.get("source", "OIDC" if value != "ALL" else "Default"),
                   oidc=None if value == "ALL" else value, favorites=favorites(s, n),
                   revoked=key == "revoked", keyDate="Nov 30, 2026" if key == "sample" else
                   "" if key or n in (0, 3, 6) else "Mar 16, 2026")
    return row


def profiles(request, s, data, page):
    n, admin = s["viewer"], mode(s) == "admin"
    target = request.GET.get("person", str(n) if page == "profile" else "")
    if target and (not target.isascii() or not target.isdigit() or len(target) > 4 or int(target) >= len(NAMES)):
        raise Http404
    target = int(target) if target else None
    scoped = None
    if not admin and target != n:
        scoped = next((t for t in s["teams"] if t["id"] == request.GET.get("team")), None)
        if not scoped or not manages(scoped, n) or not member(scoped, target):
            raise Http404
    teams = [scoped] if scoped else [t for t in s["teams"] if admin or member(t, n)]
    people = range(len(NAMES)) if admin else {n, target}
    rows = [profile_row(s, i, i == target, scoped) for i in people]
    allowed = {i for row in rows for i in row["grants"]}
    allowed.update(e["item"] for row in rows for e in row["events"] if e["item"])
    data.update(profiles=rows, person=target, teamSlug=scoped and scoped['slug'], scope=scoped and scoped["id"],
                groups={t["id"]: t["name"] for t in teams},
                catalog=[r.record() for r in CATALOG if admin or r.number in allowed])


@lru_cache(maxsize=2)
def packed_history(compress):
    raw = json.dumps(history()[0], separators=(",", ":")).encode()
    return gzip.compress(raw, compresslevel=2) if compress else raw


@never_cache
@require_safe
def report_data(request):
    _, state = demo.snapshot(request)
    if mode(state) != "admin":
        raise Http404
    compress = "gzip" in request.headers.get("Accept-Encoding", "")
    response = HttpResponse(packed_history(compress), content_type="application/json")
    if compress:
        response["Content-Encoding"] = "gzip"
    response["Vary"] = "Accept-Encoding, Cookie"
    return response


@never_cache
@require_safe
@ensure_csrf_cookie
def screen(request, page):
    key, s = demo.snapshot(request)
    n, role = s["viewer"], mode(s)
    admin = role == "admin"
    if not admin and page not in ("tools", "teams", "profile", "app"):
        return redirect("dashboard:index")
    username = s["names"].get(str(n)) or NAMES[n]
    data = dict(viewer=n, version=s["version"], role=role, page=page)
    ctx = dict(preview=True, admin_view=admin, demo_page=page, demo_role=role, sample=data,
               user=dict(username=username, is_authenticated=True, is_staff=admin,
                         initials="".join(word[0] for word in username.split()[:2])))
    if n in s["blocked"]:
        template = "preview/blocked.html"
    elif page in ("tools", "app"):
        allowed = access(s, n)
        catalog = [t for t in CATALOG if t.number in allowed]
        if page == "app":
            item = next((t for t in catalog if t.app and t.slug == request.GET.get("item")), None)
            if not item:
                raise Http404
            examples = {
                13: ["Validate the weekly report", "Review queue coverage", "Prepare a shift handoff"],
                14: ["Duplicate transaction review", "Referral follow-up", "Account change review"],
                15: ["Policy exception", "Record quality check", "Assignment review"],
                25: ["Add analyst access", "Review existing grants", "Renew a team role"],
                27: ["Alert triaged", "Owner assigned", "Investigation notes reviewed"],
                35: ["New referral", "Supporting information", "Final review"],
                44: ["Catalog release", "Maintenance window", "Service update"],
                45: ["Reporting", "Case management", "Identity services"],
                46: ["Morning coverage", "Afternoon rotation", "Overnight handoff"],
                52: ["Response targets", "Queue age", "Monthly service summary"],
            }
            ctx.update(app=item, paths=allowed[item.number],
                       records=zip(examples[item.number], (NAMES[i] for i in (0, 25, 168)),
                                   ("Nov 30 · 15:15", "Nov 30 · 13:10", "Nov 29 · 23:12"),
                                   ("In progress", "Pending", "Completed")))
        ctx.update(all_tools=catalog, teams=[dict(t, tools=[INDEX[i].slug for i in grants(t, n)])
                   for t in s["teams"] if member(t, n)], categories=sorted({t.category for t in catalog}))
        data.update(favorites=favorites(s, n))
        template = "preview/" + page + ".html"
    elif page in ("teams", "catalog"):
        if directory(s, data, request.GET.get("team")):
            ctx["manager_guide"] = manager_guide()
        template = "preview/teams.html"
    elif page in ("users", "profile"):
        profiles(request, s, data, page)
        template = "preview/profiles.html"
    else:
        data.update(catalog=[r.record() for r in CATALOG], changes=s["changes"], users=NAMES,
                    teams=TEAM_NAMES, operations=OPERATIONS)
        template = "preview/reports.html"
    return demo.attach(render(request, template, ctx), key)


account_pages = [path("login/", login, name="login"), path("logout/", logout, name="logout")]
dashboard_pages = [path("", screen, {"page": "tools"}, name="index")]
demo_pages = [
    path("view/<slug:role>/", switch_view, name="switch_view"),
    path("sample/", demo.update, name="sample"),
    path("history/", report_data, name="history"),
    *[path(url + "/", screen, {"page": page}, name=name) for url, page, name in [
        ("teams", "teams", "teams"), ("profile", "profile", "profile"), ("app", "app", "app"),
        ("analytics", "overview", "index"), ("users", "users", "users"), ("catalog", "catalog", "catalog"),
        ("activity", "audit", "logs"), ("tool-usage", "tools-log", "tools_log"),
        ("api-usage", "api", "api_log"), ("registry", "registry", "registry"),
    ]],
]
urlpatterns = [
    path("", login),
    path("accounts/", include((account_pages, "accounts"))),
    path("dashboard/", include((dashboard_pages, "dashboard"))),
    path("demo/", include((demo_pages, "soc_admin"))),
]
