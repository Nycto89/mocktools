import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

import pytest
from django.contrib.staticfiles import finders
from django.test import Client

from mocktools.preview_catalog import member
from mocktools.preview_history import history

pytestmark = pytest.mark.urls("mocktools.preview_urls")


@pytest.fixture
def admin_view(client):
    response = client.get("/demo/view/admin/")
    assert response.status_code == 302 and response.url == "/demo/analytics/"
    return client


class Page(HTMLParser):
    def __init__(self, response):
        super().__init__()
        assert response.status_code == 200
        self.elements = []
        self.options = {}
        self.group = None
        self.feed(response.content.decode())

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        self.elements.append((tag, values))
        if "data-option" in values:
            self.group = values["data-option"]
            self.options[self.group] = []
        if self.group and tag == "button":
            self.options[self.group].append(values["data-value"])

    def handle_endtag(self, tag):
        if tag == "fieldset":
            self.group = None

    def tags(self, tag):
        return [attrs for name, attrs in self.elements if name == tag]


def test_login_button_opens_sample_dashboard_and_sign_out_returns(client):
    login = Page(client.get("/", follow=True))
    assert not login.tags("input") and not login.tags("form")
    assert all(d.get("id") == "directory" for d in login.tags("dialog"))
    assert [item.get("id") for item in login.tags("canvas")] == ["network-globe"]
    assert "Simulated city network." in login.tags("canvas")[0]["aria-label"]
    assert any(link.get("rel") == "modulepreload" and link.get("href") == "/static/soctools_login/geography.js"
               for link in login.tags("link"))
    assert not any(s.get("id") == "soc-globe-geography" for s in login.tags("script"))
    assert not any("/bootstrap/js/" in s.get("src", "") for s in login.tags("script"))
    assert b'class="solar"' not in client.get("/").content
    assert not any("data-zoom" in a for a in login.tags("button"))
    assert not any("data-ocean" in a for _, a in login.elements)
    assert any(s.get("src") == "/static/soctools_login/soctools.js" for s in login.tags("script"))
    assert not any("landscape" in item.values() for item in login.tags("canvas"))
    [button] = [a for a in login.tags("a") if "soc-signin" in a.get("class", "").split()]

    response = client.get(button["href"])
    dashboard = Page(response)
    assert "preview/tools.html" in [t.name for t in response.templates]
    assert button["href"] == "/dashboard/"
    assert "report" not in response.context and "recent_activity" not in response.context
    assert "Jamie Brooks" in response.content.decode()
    assert "sessionid" not in client.cookies
    assert all(el.get("type") == "search" for el in dashboard.tags("input"))
    assert not dashboard.tags("textarea")
    assert any(a.get("href") == "/accounts/logout/" for a in dashboard.tags("a"))
    assert Page(client.get("/accounts/logout/", follow=True)).tags("canvas")


@pytest.mark.parametrize("path", ["/accounts/login/", "/dashboard/"])
def test_preview_uses_bundled_static_assets(client, path):
    page = Page(client.get(path))
    urls = [s["src"] for s in page.tags("script") if "src" in s]
    urls += [s["href"] for s in page.tags("link") if s.get("rel") in ("stylesheet", "modulepreload")]
    assert urls
    for url in urls:
        assert url.startswith("/static/")
        assert finders.find(urlsplit(url).path.removeprefix("/static/")), url


@pytest.mark.parametrize("path", ["/tools/fang/", "/api/health/", "/admin/", "/accounts/forgot-password/"])
def test_preview_does_not_mount_application_endpoints(client, path):
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("path", ["/accounts/login/", "/dashboard/"])
def test_preview_does_not_accept_submissions(client, path):
    assert client.post(path).status_code == 405


@pytest.mark.parametrize("path", ["/dashboard/", "/demo/teams/", "/demo/analytics/", "/demo/activity/", "/demo/users/"])
def test_globe_is_exclusive_to_login(admin_view, path):
    response = admin_view.get(path)
    page = Page(response)
    assert not page.tags("canvas")
    assert b"soc-globe-geography" not in response.content
    assert b"soctools_login/geography.js" not in response.content
    assert b"soctools_login/soctools.js" not in response.content
    assert b"topojson" not in response.content
    assert any("data-ocean" in el for el in page.tags("div"))
    assert page.options["ocean"] == ["binary", "matrix", "travelers", "sci-fi", "particles"]
    assert b">Sci-Fi</button>" in response.content
    assert page.options["motion"] == ["live", "still", "off"]
    assert page.options["lift"] == ["on", "off"]
    assert b"Tool animation" in response.content
    assert page.options["theme"] == ["dark", "light"]
    assert "density" not in page.options
    assert b"Density" not in response.content
    assert "accent" not in page.options and "variant" not in page.options
    assert any("data-theme-toggle" in button for button in page.tags("button"))


def test_supplied_frames_are_never_loaded_as_app_art():
    for name in ("css/secops.css", "soctools_login/soctools.css"):
        css = Path(finders.find(name)).read_text(encoding="utf-8")
        assert ".jpg" not in css


def snapshot(client, path="/dashboard/"):
    return client.get(path).context["sample"]


def edit(client, operation, status=200, **values):
    version = values.pop("version") if "version" in values else snapshot(client)["version"]
    response = client.post("/demo/sample/", data=json.dumps(dict(operation=operation, version=version, **values)),
                           content_type="application/json")
    assert response.status_code == status, response.content[:120]
    return response


@pytest.mark.parametrize("path", ["analytics", "activity", "users", "tool-usage", "api-usage", "registry", "catalog"])
@pytest.mark.parametrize("role", ["normal", "manager"])
def test_admin_routes_block_users_and_managers(client, role, path):
    client.get(f"/demo/view/{role}/")
    response = client.get(f"/demo/{path}/?role=admin")
    assert response.status_code == 302 and response.url == "/dashboard/"
    assert client.get("/demo/history/").status_code == 404


def test_login_landing_and_signed_cookie(admin_view):
    assert b'href="/demo/analytics/"' in admin_view.get("/").content
    assert len(admin_view.get("/dashboard/").context["all_tools"]) == 52
    assert admin_view.get("/demo/view/normal/").url == "/dashboard/"
    assert b"Password Generator" not in admin_view.get("/dashboard/").content
    assert admin_view.get("/demo/view/other/").status_code == 404
    assert admin_view.post("/demo/view/admin/").status_code == 405
    admin_view.get("/demo/view/admin/")
    admin_view.cookies["soctools_workspace"] = "admin"
    assert admin_view.get("/demo/users/").status_code == 302
    admin_view.get("/demo/view/admin/")
    admin_view.get("/accounts/logout/")
    assert admin_view.get("/demo/users/").status_code == 302


def test_cards_and_modal_sizes(admin_view):
    response = admin_view.get("/dashboard/")
    page = Page(response)
    cards = [attrs for _,attrs in page.elements if "data-slug" in attrs]
    targets = {b["data-bs-target"][1:] for b in cards if b.get("data-bs-target")}
    modals = [a for a in page.tags("div") if "data-tool-modal" in a]
    assert len({c["data-slug"] for c in cards}) == 52
    assert len(modals) == len(targets) == 42 and {m["id"] for m in modals} == targets
    assert {m["data-size"] for m in modals} == {"s", "m", "l", "xl", "xxl"}
    apps = [a for a in cards if a.get("href")]
    assert len(apps) == 10
    for a in apps:
        assert "target" not in a and admin_view.get(a["href"]).status_code == 200
    assert not any(tag == "iframe" for tag,_ in page.elements)


def test_visible_teams_and_ordinary_member(client):
    response = client.get("/dashboard/")
    assert len(response.context["all_tools"]) == 14
    assert any(a.get("href") == "/demo/teams/" and a.get("target") == "_blank" for a in Page(response).tags("a"))
    assert client.get("/demo/teams/?team=platform-support").status_code == 404
    assert client.get("/demo/app/?item=service-review").status_code == 404
    assert client.get("/demo/app/?item=json-formatter").status_code == 404
    sample = snapshot(client, "/demo/teams/")
    assert len(sample["directory"]) == 2 and not sample["runs"] and not sample["candidates"]
    assert not sample["changes"]
    assert client.get("/demo/profile/?person=168&team=TEAM-01").status_code == 404
    edit(client, "roster", 400, team=sample["directory"][0])
    edit(client, "admin", 400, person=25)


def test_guide_follows_management_access(client):
    url = "/demo/teams/"
    assert b"Onboard a member" not in client.get(url).content
    for role in ("manager", "admin"):
        client.get(f"/demo/view/{role}/")
        page = client.get(url + "?team=detection-engineering")
        assert b"<h3>Onboard a member</h3>" in page.content
        assert b"### Onboard" not in page.content
    client.get("/demo/view/normal/")
    assert b"Onboard a member" not in client.get(url).content


def test_guide_text_is_literal_and_optional(client, settings, tmp_path):
    client.get("/demo/view/manager/")
    settings.BASE_DIR = tmp_path
    folder = tmp_path / "docs" / "preview"
    folder.mkdir(parents=True)
    url = "/demo/teams/"
    assert b"Guide unavailable" in client.get(url).content
    guide = folder / "team-manager.md"
    guide.write_text("### Review <b>roles</b>\n\nCheck <em>permissions</em>.", encoding="utf-8")
    response = client.get(url).content
    assert b"<h3>Review &lt;b&gt;roles&lt;/b&gt;</h3>" in response
    assert b"<p>Check &lt;em&gt;permissions&lt;/em&gt;.</p>" in response
    guide.write_text("### New heading\n\nNew paragraph.", encoding="utf-8")
    assert b"<h3>New heading</h3>" in client.get(url).content


def test_view_handoff_and_session_isolation(client):
    own = snapshot(client)
    edit(client, "favorites", items=[13, 3])
    edit(client, "favorites", 409, items=[], version=own["version"])
    assert snapshot(client, "/demo/profile/")["profiles"][0]["favorites"] == [13, 3]
    assert snapshot(Client())["favorites"] == own["favorites"]
    edit(client, "favorites", 400, items=[52])
    edit(client, "favorites", 400, items=[1,1])
    edit(client, "favorites", 400, items=list(range(11)))
    edit(client, "reset")
    assert snapshot(client)["favorites"] == own["favorites"]


def test_csrf_and_demo_boundary():
    client = Client(enforce_csrf_checks=True)
    current = snapshot(client)
    response = client.post("/demo/sample/", data=json.dumps(dict(operation="reset",version=current["version"])),
                           content_type="application/json")
    assert response.status_code == 403
    assert snapshot(client) == current


def test_manager_scope_and_shared_region(client):
    client.get("/demo/view/manager/")
    sample = snapshot(client, "/demo/teams/")
    assert set(sample["runs"]) == {"TEAM-01"}
    assert [sum(1 for e in sample["runs"]["TEAM-01"] if e["day"] >= 180-n) for n in (7,30,90)] == [209,793,2248]
    assert not client.get("/demo/profile/?person=168&team=TEAM-04").status_code == 200
    edit(client,"region",400,person=0,team="TEAM-01",value="ALL")
    edit(client,"region",400,person=168,team="TEAM-04",value="ALL")
    edit(client,"region",person=168,team="TEAM-01",value="LATAM")
    scoped = snapshot(client,"/demo/profile/?person=168&team=TEAM-01")
    user = next(r for r in scoped["profiles"] if r["i"] == 168)
    assert user["region"] == "LATAM"
    assert "keyDate" not in user and "favorites" not in user
    assert all(0 in row["teams"] for row in user["events"])
    client.get("/demo/view/admin/")
    assert snapshot(client,"/demo/teams/")["overrides"][168]["value"] == "LATAM"


def test_managers_and_additive_access(client):
    client.get("/demo/view/manager/")
    t = snapshot(client, "/demo/teams/")["directory"][0]
    assert member(t,0)["manager"] and not member(t,0)["roles"]
    edit(client, "catalog", 400, team=t)
    member(t,0)["manager"] = False
    edit(client, "roster", 400, team=t)
    member(t,0)["manager"] = True
    t["roster"].append(dict(id=27,manager=False,roles=[]))
    edit(client, "roster", team=t)
    assert not member(snapshot(client, "/demo/teams/")["directory"][0],27)["roles"]
    member(t,27)["roles"] = [r["id"] for r in t["roles"]]
    edit(client, "roster", team=t)
    t["roles"][0]["grants"].append(52)
    edit(client,"roster",400,team=t)
    client.get("/demo/view/admin/")
    rows = snapshot(client,"/demo/users/")["profiles"]
    assert set(rows[27]["grants"]) == {1,2,3,8,13}
    assert len(rows[168]["grants"]) == 7 and len(rows[168]["grants"][2]) == 2


def test_removing_and_restoring_catalog_does_not_revive_role(admin_view):
    t = snapshot(admin_view,"/demo/catalog/")["directory"][0]
    t["items"].remove(2)
    edit(admin_view,"catalog",team=t)
    t["items"].append(2)
    edit(admin_view,"catalog",team=t)
    rows = snapshot(admin_view,"/demo/users/")["profiles"]
    assert len(rows[168]["grants"][2]) == 1 and 2 in rows[0]["grants"]
    assert all(2 not in r["grants"] for r in snapshot(admin_view,"/demo/catalog/")["directory"][0]["roles"])


def test_app_access_after_catalog_change(client):
    """A bookmark or favorite cannot keep an app accessible after its grant is removed."""
    url = "/demo/app/?item=case-queue"
    item = client.get(url).context["app"].number
    edit(client, "favorites", items=[item])
    assert item in snapshot(client)["favorites"]

    client.get("/demo/view/admin/")
    teams = snapshot(client, "/demo/catalog/")["directory"]
    team = next(t for t in teams if t["name"] == "Investigations")
    team["items"].remove(item)
    edit(client, "catalog", team=team)
    client.get("/demo/view/normal/")
    assert client.get(url).status_code == 404
    assert item not in snapshot(client)["favorites"]
    edit(client, "favorites", 400, items=[item])

    client.get("/demo/view/admin/")
    team["items"].append(item)
    edit(client, "catalog", team=team)
    client.get("/demo/view/normal/")
    assert client.get(url).status_code == 404
    assert item not in snapshot(client)["favorites"]


def test_offboard_restore_and_last_admin(admin_view):
    edit(admin_view, "admin", person=246)
    edit(admin_view, "admin", person=43)
    edit(admin_view, "admin", 400, person=18)
    edit(admin_view, "offboard", person=25)
    admin_view.get("/demo/view/normal/")
    assert b"Sign-in blocked" in admin_view.get("/dashboard/").content
    admin_view.get("/demo/view/admin/")
    edit(admin_view, "restore", person=25)
    p = snapshot(admin_view,"/demo/users/?person=25")["profiles"][25]
    assert p["events"] and not p["grants"] and p["revoked"] and not p["teams"]
    edit(admin_view, "admin", person=43)
    edit(admin_view, "admin", person=18)
    assert admin_view.get("/demo/users/").status_code == 302


def test_usage_reconciles_across_reports(admin_view):
    daily, teams, profiles = history()
    assert admin_view.get("/demo/history/").status_code == 200
    assert sum(len(a) for a,_ in daily[-30:]) == 5336
    assert sum(len(a) for _,a in daily[-30:]) == 13126
    assert sum(sum(row[3] >= 400 for row in a) for _,a in daily[-30:]) == 152
    assert sum(len([r for r in a if not r[-1]]) for a,_ in daily[-30:]) == 4171
    user = [e for e in profiles[0] if e["kind"]=="Tool" and e["day"]>=173 and 0 in e["teams"]]
    assert len(user) == sum(e["actor"]==0 and e["day"]>=173 for e in teams["TEAM-01"])
