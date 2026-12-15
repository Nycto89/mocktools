# SOCTools Web · Atlas

A desktop design reference for an analyst workspace, team management and site administration. It runs locally with fictional people, permissions and activity. The sign-in button opens a demo. It never asks for credentials or runs a real tool.

**[Start the engineering handoff](docs/handoff/engineering.md)** · [Three workstreams](docs/handoff/README.md) · [25-page visual guide](docs/handoff/SOCTools-Web-Design-Guide.pdf) · [Run the preview](#run-the-preview)

For a first review, use the [read-only request](docs/handoff/engineering.md#first-review) and copy the [review record](docs/handoff/review-record.md) into your private tracker. The [27 acceptance checks](docs/handoff/acceptance.md) cover the migration from sign-in through rollback. Keep this documentation revision alongside the `8d92a60` code baseline.

## Design standards

Start with [the Atlas design standard](DESIGN.md) for visual decisions. Use the [interaction guide](docs/design/patterns.md) for state changes, accessibility and adoption in another product. The [theme variables](docs/design/tokens.css) work independently of the preview.

Open [docs/design/index.html](docs/design/index.html) in a browser from a local clone to compare screens in both themes and try the controls offline.

## Watch the walkthroughs

| Audience | What to look for | Video |
| --- | --- | --- |
| Analysts and team managers | Find and favorite tools, launch an app, review access, edit team roles and explore activity. | [Analyst and manager · 2 min](docs/handoff/videos/SOCTools-Analyst-Manager-2min-1080p.mp4) |
| Site administrators | Follow an error into a log, review a registry item, trace a grant and verify the outcome of offboarding. | [Administrator · 2 min](docs/handoff/videos/SOCTools-Admin-2min-1080p.mp4) |

Both Full HD MP4s are ordinary Git files. Open them in `docs/handoff/videos/` after cloning. No Git LFS, extra media download or running server is required to watch. The films use a staged walkthrough and shortened interactions. The JSON Formatter output is illustrative. Live execution stays disabled in the preview.

## Run the preview

Use a separate directory and an approved Python 3.13 environment. These commands are for Windows PowerShell. If the repository is already cloned, start in its root and skip the first two commands.

```powershell
git clone --depth 1 https://github.com/Nycto89/mocktools.git soctools-review
Set-Location ./soctools-review
python --version
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-preview.txt
.\.venv\Scripts\python.exe manage.py check --settings=mocktools.preview_settings
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000 --settings=mocktools.preview_settings
```

Open [the preview](http://127.0.0.1:8000/) in a desktop browser. Stop with Ctrl+C. On macOS or Linux, use `python3.13 -m venv .venv` and `.venv/bin/python`. Use the package source approved for your workstation. With an existing suitable environment, skip creation and installation. The preview needs no environment file, database, migration, external account or front-end build.

**Keep this server on loopback.** Anyone with access can change the demo identity, including to Admin. Use fictional values only. This checkout is for design review and has no production authentication, real API credentials, external providers or deployment configuration.

## Try one connected workflow

1. Press **Login**. Search for `prettify`, open JSON Formatter and close it with Escape. Clear a nonsense query and check that the grid returns. Star Case Queue, then open it in the same tab. Check My profile for the favorite.
2. Choose **Manager** in the header. Open My teams in its own window. In Detection Engineering, compare Members, Roles, Analytics and the Markdown manager guide. Switch to Operations and check which controls disappear.
3. Choose **Admin**. Start in Analytics. Open a log and export a filtered result. Change a team catalog in Teams, check membership in My teams and trace the result in Users → Effective access.
4. Use **Reset sample data** in the account menu before comparing totals. Keep one server process and hostname. Refresh other windows after changes. Sample edits expire after four hours without a write, cache eviction, restart, reset or sign-out. Registry proposals and review events stay on the open report page. Display settings belong to the browser.

## Verify the reference

**[Rendering audit and internal test steps](docs/handoff/rendering/README.md)** · [Automated tests](tests/render_audit/README.md) · [Optional Three.js benchmark](tests/render_audit/bench/README.md#optional-threejs-comparison)

To try the timing, Wireframe and Binary wave changes, stop any earlier profiler with Ctrl+C. From the clone root with the preview environment active, run the following.

```powershell
python tests/profile_render.py --candidate
```

Open [Rendering check](http://127.0.0.1:8765/) and confirm **Candidate**. Use **Start check** for measurements or **Remote comparison** → **Original** for hands-on testing. Restart without `--candidate` for **Baseline**. This leaves the normal Django preview unchanged. No Three.js installation is needed for these checks.

**[Globe and Binary ocean detail comparison](tests/render_check/detail.html)** runs offline. Open `tests/render_check/detail.html` from your local checkout in a desktop browser. No server or installation is required.

Both profiler builds also link to this same experiment under [Detail & speed](http://127.0.0.1:8765/detail/). Choose **Globe** or **Binary ocean**. Start at **A** and press **S** to compare normal and half speed. Press **S** again before comparing **A** for 100%, **B** for 75% or **C** for 50%. The globe changes land density and retains all [114 office cities](docs/handoff/rendering/README.md#office-cities) and their decorative lights. The ocean changes trail length across all four waves. These controls only affect the comparison page.

Restart the profiler after updating the checkout. It runs on loopback independently of the regular preview.

- **[Remote comparison](http://127.0.0.1:8765/remote/)** lets you drag the globe and try search and a tool dialog under Original, Flow, Steady and Still. Flow keeps the rotation and moving crests while holding fine patterns in place. [What to compare](docs/handoff/performance.md#remote-comparison)
- **[Start check](http://127.0.0.1:8765/)** measures seven scenes in about 40 seconds. Choose **Compare renderers** for a separate 25-second trial. See [what the measurements mean](docs/handoff/performance.md#compare-rendering-on-a-workstation) and [how the preview selects its renderers](docs/handoff/performance.md#renderer-decision).

Run the following from the checkout root in a second terminal. The Python application tests and the independent synthetic event checks have different scopes.

```powershell
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe tests/measure_preview.py
.\.venv\Scripts\python.exe docs/handoff/audit/test_contract.py
.\.venv\Scripts\python.exe docs/handoff/audit/check_events.py docs/handoff/audit/events.jsonl docs/handoff/audit/expected.jsonl
```

The globe tests need Node.js with native module support. The browser walkthrough also needs an installed Node Playwright package, its compatible Chromium or Chrome selected via `CHROME_PATH`, and the running loopback server. Run it only against this sample.

```powershell
node --test tests/globe.test.mjs
node tests/preview.cjs http://127.0.0.1:8000
node tests/motion.cjs http://127.0.0.1:8000
node tests/ocean.cjs http://127.0.0.1:8000
```

## Porting the design

**Preserve every existing workflow and its usability.** Treat the current application as the authority for capabilities, permissions and exceptions. Compare it to the design one workflow at a time. Keep your approved sign-on, service logic, data access, Markdown help, audits and delivery process. Leave the role switch, generated records, sample settings, videos and handoff files out of deployed builds.

Review the [transfer plan](docs/handoff/README.md), [measurement worksheet](docs/handoff/performance.md) and [asset credits](docs/soctools_login/THIRD-PARTY-NOTICES.txt). Keep organizational evidence, real data, work tickets and implementation details in approved private systems.
