"""Non-production session model. Only synthetic preview data can change.

A signed random browser ID addresses an expiring copy in local process memory.
Keep the lock around compare-and-save, never around generating usage reports.
"""
import json
import re
import secrets
from threading import RLock

from django.core.cache import cache
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST

from .preview_catalog import (ADMIN_IDS, ANALYST_ID, MANAGER_ID, INDEX, NAMES, REGIONS,
                              access, account_id, fresh_state, manages, member)

LOCK = RLock()
COOKIE = "soctools_workspace"
TTL = 4 * 60 * 60


def initial():
    return dict(fresh_state(), viewer=ANALYST_ID)


def snapshot(request):
    key = request.get_signed_cookie(COOKIE, default="")
    state = cache.get(key) if key else None
    if state is None:
        key, state = secrets.token_urlsafe(24), initial()
        cache.set(key, state, TTL)
    return key, state


def attach(response, key):
    response.set_signed_cookie(COOKIE, key, httponly=True, samesite="Strict")
    return response


def switch(request, role):
    with LOCK:
        key, state = snapshot(request)
        if role == "normal":
            person = ANALYST_ID
        elif role == "manager":
            person = MANAGER_ID
        elif role == "admin":
            person = next(i for i in (*ADMIN_IDS, *state["admins"]) if i in state["admins"])
        else:
            return None
        state["viewer"] = person
        state["version"] += 1
        cache.set(key, state, TTL)
        return key, state


def require(value):
    if not value:
        raise ValueError("Invalid sample change")


def text(s, limit):
    require(isinstance(s, str) and 0 < len(s.strip()) <= limit and s.isprintable())
    return s.strip()


def selection(values, choices):
    require(isinstance(values, list) and len(set(values)) == len(values))
    require(all(type(x) is int and x in choices for x in values))
    return values


def save_team(state, payload, admin):
    draft = payload["team"]
    viewer = state["viewer"]
    tid = draft["id"]
    current = next((t for t in state["teams"] if t["id"] == tid), None)
    operation = payload["operation"]
    if operation == "remove":
        require(admin and current)
        state["teams"].remove(current)
        return "Team removed", tid
    if operation == "create":
        require(admin and not current and len(state["teams"]) < 50)
        state["nextTeam"] += 1
        require(tid == f'TEAM-{state["nextTeam"]:02}')
        slug = text(draft["slug"], 48)
        require(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug))
        require(not any(t["slug"] == slug for t in state["teams"]))
        state["teams"].append(dict(id=tid, slug=slug, name=text(draft["name"], 64),
                                   sample=False, roles=[], items=[], roster=[]))
        return "Team created", tid
    require(current and (admin or manages(current, viewer)))
    if operation == "catalog":
        require(admin)
        current["items"] = selection(draft["items"], INDEX)
        for role in current["roles"]:
            role["grants"] = [x for x in role["grants"] if x in current["items"]]
        return "Team catalog updated", tid
    require(operation == "roster")
    prior = {r["id"] for r in current["roles"]}
    roles, known, names = [], set(), set()
    for r in draft["roles"]:
        rid = r["id"]
        name = text(r["name"], 48)
        require(rid not in known and name.casefold() not in names and len(roles) < 60)
        if rid not in prior:
            state["nextRole"] += 1
            require(rid == f'ROLE-{state["nextRole"]:04}')
        known.add(rid)
        names.add(name.casefold())
        roles.append(dict(id=rid, name=name, grants=selection(r["grants"], current["items"])))
    roster, seen = [], set()
    for row in draft["roster"]:
        n = row["id"]
        require(type(n) is int and 0 <= n < len(NAMES) and n not in seen and n not in state["blocked"])
        require(type(row["manager"]) is bool and isinstance(row["roles"], list))
        require(set(row["roles"]) <= known and len(row["roles"]) == len(set(row["roles"])))
        require(member(current, n) or not (row["roles"] or row["manager"]))
        roster.append(dict(id=n, manager=row["manager"], roles=row["roles"]))
        seen.add(n)
    require(admin or any(m["manager"] for m in roster))
    action = "Roles updated" if roles != current["roles"] else "Membership updated"
    current.update(roles=roles, roster=roster)
    return action, tid


def apply(state, payload):
    viewer = state["viewer"]
    admin = viewer in state["admins"]
    operation = payload["operation"]
    n = payload.get("person", viewer)
    require(type(n) is int and 0 <= n < len(NAMES))
    key, target = str(n), account_id(n)
    if operation == "reset":
        return dict(initial(), viewer=viewer if viewer in (*ADMIN_IDS, MANAGER_ID, ANALYST_ID) else ANALYST_ID)
    require(viewer not in state["blocked"] and (n not in state["blocked"] or operation == "restore"))
    if operation in ("create", "remove", "catalog", "roster"):
        action, target = save_team(state, payload, admin)
    elif operation == "region":
        team = next((t for t in state["teams"] if t["id"] == payload.get("team")), None)
        require(admin or (team and viewer != n and manages(team, viewer) and member(team, n)))
        region = payload["value"]
        if admin and region == "auto":
            state["regions"].pop(key, None)
        else:
            require(region in REGIONS)
            state["regions"][key] = dict(value=region, source="Admin override" if admin else "Manager override")
        action = "Region updated"
    elif operation in ("offboard", "restore", "admin"):
        require(admin)
        if operation == "restore":
            state["blocked"].remove(n)
            action = "Account restored"
        else:
            if n in state["admins"]:
                require(len(state["admins"]) > 1)
                state["admins"].remove(n)
                action = "Site admin removed"
            elif operation == "admin":
                state["admins"].append(n)
                action = "Site admin granted"
            if operation == "offboard":
                require(n != viewer)
                state["blocked"].append(n)
                state["keys"][key] = "revoked"
                state["favorites"][key] = []
                for team in state["teams"]:
                    team["roster"] = [m for m in team["roster"] if m["id"] != n]
                action = "Account offboarded"
    elif operation == "favorites":
        require(viewer == n and len(payload["items"]) <= 10)
        state["favorites"][key] = selection(payload["items"], access(state, n))
        action = "Favorites updated"
    elif operation == "display":
        require(viewer == n)
        state["names"][key] = text(payload["name"], 64) if payload["name"] else ""
        action = "Display name updated"
    elif operation == "key":
        require(viewer == n)
        state["keys"][key] = "sample"
        action = "Personal key replaced"
    else:
        raise ValueError()
    if operation in ("remove", "catalog", "roster"):
        for owner, favorites in state["favorites"].items():
            allowed = access(state, int(owner))
            state["favorites"][owner] = [i for i in favorites if i in allowed]
    state["changes"].insert(0, dict(action=action, target=target, actor=viewer,
                                    team=payload.get("team") if operation == "region" else None,
                                    serial=state["version"] + 1))
    del state["changes"][160:]
    return state


@never_cache
@require_POST
@csrf_protect
def update(request):
    if request.content_type != "application/json" or len(request.body) > 65536:
        return JsonResponse({"error": "Unsupported preview request."}, status=400)
    with LOCK:
        key, state = snapshot(request)
        try:
            data = json.loads(request.body)
            if data["version"] != state["version"] or key != request.get_signed_cookie(COOKIE, default=""):
                return JsonResponse({"error": "The sample changed in another window. Reload before editing."}, status=409)
            version = state["version"]
            state = apply(state, data)
        except (ValueError, KeyError, TypeError, AttributeError, RecursionError):
            return JsonResponse({"error": "The change was not saved. Review the current permissions."}, status=400)
        state["version"] = version + 1
        cache.set(key, state, TTL)
        return JsonResponse({"version": state["version"], "admin": state["viewer"] in state["admins"]})
