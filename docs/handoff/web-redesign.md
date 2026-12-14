# 1 · Web redesign

[Handoff index](README.md) · [Visual guide](SOCTools-Web-Design-Guide.pdf) · [Performance](performance.md) · [Audit examples](audit/README.md)

**The design defines the appearance. The application you maintain defines what users must still be able to do.** Preserve the complete workflow, including exceptions, keyboard behavior and links. A missing example in this repository leaves the corresponding real feature in scope.

The following is a porting specification for the sample. Treat behavior changes as explicit decisions for the product owner. The public project makes no claims about the configuration or effectiveness of another implementation.

## Before changing a page

Use an approved test account and record a private baseline for each journey. Include current URL and entry points, user and team scope, visible data, allowed and denied server results, validation, side effects, errors, help links, loading and cache behavior. Identify a comparable test or capture the missing assertion. Keep existing role checks in place throughout the transition.

| Stage | Port into the target application | Evidence to collect before widening scope |
| --- | --- | --- |
| 1. Shared frame | Login artwork, navigation, theme, motion and focus. Connect the single sign-on button to the existing identity provider. | Confirm new and returning sign-in, approved landing pages, no-access state, keyboard access and sign-out. |
| 2. Analyst journey | One frequent modal tool, a heavier tool and an app through the existing registry and loader. | Check real validation, results, exceptions, cancellation, access changes, search recovery and timing. Expand only after comparison with the baseline. |
| 3. People and teams | Existing member workflows, team catalogs, roles, profiles and scoped analytics. | Check two overlapping teams, manager boundaries, simultaneous changes, last-manager and last-admin rules. |
| 4. Reporting | Usage reports, site analytics, registry, certificate status and audit review. | Reconcile counts, filters, time window, exports, data restrictions and missing history. Verify reporting permissions on the server. |
| 5. Release | Review the behavior differences for each page and the reference assets actually used. | Record revision, tests, unresolved decisions, owner and a tested way to restore the prior view. Validate the deployed build separately. |

For each stage, use the target application's normal release and rollback mechanism. If a regression appears, revert that presentation change and retain earlier verified workflows. Keep data migrations, permission changes and irreversible administrative actions separate from visual rollback.

## Login and Tools

- Keep the existing logo and adapt tool icon colors to the theme. Use a single sign-on button. The globe, subtle stars and seamless illumination belong only on Login. Refresh resumes motion. Keep pause, rotation, wireframe and reset. Omit city labels and sizing controls. Blue traces join two marked cities, red traces start on land and end at a marked city. The map is illustrative.
- After approved authentication, ordinary users and team managers land on Tools. Site administrators land on Analytics. First sign-in creates a profile with no baseline tool grants. A repeated sign-in resolves the same identity. Keep an empty Tools view useful for someone waiting for team onboarding.
- Treat the sample count of 52 as test data. A tool always uses its configured S, M, L, XL or XXL modal. An app opens through an ordinary same-site link in the current tab. Preserve the browser’s option to open it separately. Both have the same card presentation. A favorite or bookmarked link must still pass the normal access check.
- Allow ten favorites across tools and apps. Show icon and name only. Remove a favorite from All tools and put it back on unstar. Keep independent arrow paging and a stable layout when a page empties. Exercise zero, one, ten and an attempted eleventh favorite.
- Match substrings anywhere in title, description, category and hidden search terms across both sections. Keep existing category filters available where useful. Search for `prettify`, enter a term with no matches and clear it. Verify the original columns, page controls and favorites return, including after resize.
- Keep one spacious layout. Check 960 × 900 and 960 × 980 through 2560 × 1440. Keep the dashboard within the viewport, scroll inside dialogs and leave the digital ocean visible. Verify Escape, focus return, quick reopen and a response arriving after close.
- Default to dark with Binary. Offer a light gray theme, five ocean patterns, browser-local motion preferences and a separate tool animation setting. Test Matrix, Travelers, Sci-fi and Particles as well as Binary. Still, hidden ocean or disabled lift must leave the ordinary dialog usable.
- Target 30 FPS for the globe and ocean on every desktop. Keep foreground interactions independent of that limit. Include the shared clock, preserve canvas resolution and run the [desktop and remote checks](performance.md#desktop-and-remote-sessions) with standard workstation settings before rollout.

## Teams, roles and member scope

**My teams** opens in a separate window. Show only memberships for ordinary users and every team for a site administrator. Keep membership management distinct from the site administrator’s catalog controls.

| Action | Member | Manager of this team | Site administrator |
| --- | --- | --- | --- |
| See roster and profile region | Own teams | Managed teams plus ordinary memberships | All |
| Add, remove or promote members | No | Managed team | Any team |
| Manage roles, view team analytics and manager help | No | Managed team | Any team |
| Create or remove teams, change the team catalog | No | No | Yes |
| Edit a profile region | No | Another member of a managed team | Any account, including self |
| Inspect another person | No | Details and activity for the managed team only | Site-wide, subject to protected fields |

1. From **Admin → Teams**, create a team with an editable slug suggested from its name. Assign its catalog. From **My teams**, search for and add members, then appoint the first manager. Keep bulk removal with selection and impact review. Keep per-member role assignment. A proposed bulk role change needs a separate decision.
2. New members receive no role. Multiple roles and teams grant the union of permitted items. Each manager receives their team’s full catalog without needing a role. Limit role choices to that catalog. A manager may promote other managers. Once a manager exists, only a site administrator may leave the team with none. Check concurrent edits as well as the roster controls.
3. Remove a granted item, check the affected roles, then add it back to the catalog. Old role grants stay cleared. Managers can assign it again. Verify an unrelated grant through another team survives. Repeat with team removal and a recreated slug.
4. Display one profile region across memberships. In region-filtered tools, verify the managed team first. Match NAM, LATAM, EUR or APAC, with ALL matching on either side. Site administrators bypass the regional filter. A manager sees the whole roster but cannot edit their own region. Audit changes, attempted self-edits and denials. Confirm the approved identity claim, manual override precedence and the broad ALL fallback before enabling automatic assignment.
5. Preserve the existing Markdown sources, renderer and permissions for help. The [manager example](../preview/team-manager.md) illustrates headings and paragraphs only. Check existing anchors, images, tables, nested lists, code, cross-links, direct requests, unavailable files and permission changes. Test both themes and document scrolling.

### Count team activity consistently

Count one execution once for each distinct team that granted access at execution time, even if several roles qualify. Count it once site-wide. Do not ask users to select a team for each run. A site-wide grant alone does not attribute the run to every team. Preserve event-time attribution through subsequent role changes. Distinguish former members' historical activity from the current roster.

In the reset example, Manager → Detection Engineering → Analytics has 209 runs, two failures and six active members over seven days. The 30- and 90-day totals are 793 and 2,248. Check top tools, top users, members by role, recent changes and the daily breakdown. Switch to Operations and verify manager controls and analytics disappear for the same viewer.

## Profiles, Users and account lifecycle

- Reuse individual analytics, personal activity, effective access and nonsecret details for the account owner and the appropriate administrator. Preserve the identity name and offer an editable display name. Show favorites, all qualifying grant paths and clear restricted-field handling. Keep manager detail limited to the selected managed team.
- Only the owner manages a personal API key. Model a single active key with atomic replacement and revocation. Confirm the real lifetime and account policy. Keep secrets out of user details, logs and exports. The demo issues no credential.
- From **Users**, keep the admin column separate from row navigation. Support the same immediate action on the detail page. Verify a user cannot grant themselves administrator rights. An administrator may demote themselves if another active site administrator remains. Recheck active access immediately and handle loss of access in other tabs.
- Show tool sensitivity alongside data classification in Effective access. Retain the two independent fields, labels and filters. Explain grant paths without double-counting an item. Missing ratings need an explicit state. Catalog classification changes do not confer access.
- Review offboarding impact before confirmation. Block future sign-in and automatic re-creation until explicit restoration, end sessions, revoke the key, clear grants and memberships, and retain history. Check last-manager coverage and protect the last administrator. Restoration allows a new sign-in with no revived grants or keys. Verify all of this against approved test services separately.

## Reporting and administration

| Area | Acceptance check |
| --- | --- |
| Site analytics | Follow each metric into a matching date range and filter. Distinguish executions, app actions and API requests. Provide meaningful empty, delayed and unavailable states. |
| Tool Usage Log | Opening a modal adds no execution. In the 30-day fixture, 4,171 runs plus 1,165 app actions yield 5,336 records. Filter Case Queue to failed app actions and check 14 results. |
| API Usage Log | Verify 13,126 sample requests and 152 errors over the same period. Distinguish verified identity, client, route, outcome, latency, source reference and correlation. Retain the report until any replacement service covers required history and permissions. |
| Audit Log | Trace authorized and denied changes, role and region updates, sensitive activity, report access and exports. Reconcile a user change to the actor and outcome. The sample history does not establish durable collection. |
| Exports | All site administrators can review and export the three logs in CSV and Excel. Compare every matching record, sort order and allowed field across pages and formats. Recheck access at generation and retrieval. Keep credentials, submitted values and raw addresses out. |
| Registry | Review stable IDs, owners, separate sensitivity and classification values, data types, PCI assessment, permitted logging fields and immutable revisions. Distinguish proposals from publication. Confirm who approves changes. |
| Certificate health | Show read-only health, expiration and freshness in Analytics. Verify an unavailable reading remains unknown. Keep issuance, private keys, renewal and revocation outside the application. |

## Where to look in the reference

| Start here | Follow the behavior |
| --- | --- |
| [Routes](../../mocktools/preview_urls.py) and [catalog](../../mocktools/preview_catalog.py) | `screen` resolves a sample viewer. `access` combines grants. A direct request for an unavailable app returns 404. The sample never calls an execution provider. |
| [Shell](../../templates/base.html), [motion](../../static/dashboard/tweaks.js) and [globe](../../static/soctools_login/routes.js) | Preserve lifecycle and focus. Compare the login and dashboard separately. |
| [Cards](../../templates/preview/tools.html) and [search](../../static/preview/tools.js) | Track paging, favorites, modal mounting and same-tab links. |
| [State](../../mocktools/preview_state.py), [teams](../../static/preview/teams.js) and [profiles](../../static/preview/profiles.js) | Inspect sample changes and their impact across views. Keep the target's authorized persistence paths. |
| [Generated history](../../mocktools/preview_history.py) and [reports](../../static/preview/reports.js) | Trace synthetic totals. Use scoped server-side queries and approved export services in the target. |
| [Django tests](../../tests/test_preview.py) and [browser walkthrough](../../tests/preview.cjs) | Reproduce design checks. Also test the real identity boundary, denied requests and downstream effects in the target application. |

## First implementation request

> On the assigned Web change, preserve the existing sign-on, routing and service checks. Map the shared layout, login and a single modal tool with its exception path. Capture a baseline, implement that small visual change, run relevant tests and compare both desktop extremes. Report any behavior difference, proposed rollback and missing evidence. Leave demo routes, role selection, generated data and report simulations in the reference repository.
