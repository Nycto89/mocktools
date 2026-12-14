"""Fictional catalog shared by the preview only. No tool handlers or internal records."""
from dataclasses import asdict, dataclass

from django.utils.text import slugify


@dataclass(frozen=True)
class CatalogItem:
    id: str
    title: str
    icon: str
    owner: str
    level: str
    classification: str
    pci: str
    revision: str
    types: str
    flow: str
    surface: str
    slug: str
    description: str

    @property
    def number(self):
        return int(self.id.split("-")[1])

    @property
    def category(self):
        return self.icon.removeprefix("icon-") if self.icon.startswith("icon-") else "utility"

    @property
    def app(self):
        return self.id.startswith("APP-")

    @property
    def size(self):
        return self.surface.split()[-1].lower()

    @property
    def terms(self):
        return TERMS.get(self.number, "")

    def record(self):
        return dict(asdict(self), name=self.title, mark=self.icon, type="App" if self.app else "Tool")


TERMS = {
    1: "beautify prettify lint indent minify", 2: "spreadsheet comma delimited excel",
    3: "epoch unix utc timestamp", 5: "directory membership ldap", 6: "checksum digest",
    8: "diff compare", 9: "uri domain", 10: "encode decode", 12: "employee lookup",
    13: "workload assignment ticket", 14: "investigation ticket", 17: "sanitize ioc",
    18: "pattern regular expression", 42: "guid identifier",
}
CATALOG = (
    CatalogItem("TOOL-001", "JSON Formatter", "icon-data", "Detection Engineering", "Low", "Confidential", "Out of scope", "REV-09", "Business records", "Process and display", "Modal · L", "json-formatter", "Format JSON and flag invalid fields before review."),
    CatalogItem("TOOL-002", "CSV Viewer", "icon-reports", "Detection Engineering", "Medium", "Confidential PII", "Out of scope", "REV-06", "Personal information", "Import and inspect", "Modal · XL", "csv-viewer", "Preview columns and check how a delimited file will import."),
    CatalogItem("TOOL-003", "Time Converter", "icon-utility", "Detection Engineering", "Low", "Internal", "Out of scope", "REV-04", "Operational metadata", "Process and display", "Modal · S", "time-converter", "Compare UTC timestamps, local times and Unix dates."),
    CatalogItem("TOOL-004", "Field Mapper", "icon-operations", "Detection Engineering", "Unrated", "Unclassified", "Pending", "REV-08", "Pending review", "Process and display", "Modal · L", "field-mapper", "Match incoming event fields to the team’s naming conventions."),
    CatalogItem("TOOL-005", "AD Group Members", "icon-directory", "Access Management", "High", "Internal", "Out of scope", "REV-05", "Directory groups", "Read and display", "Modal · M", "ad-group-members", "Review membership and ownership of a directory group."),
    CatalogItem("TOOL-006", "Hash Generator", "icon-utility", "Threat Intelligence", "Low", "Confidential", "Out of scope", "REV-10", "Business records", "Generate and display", "Modal · L", "hash-generator", "Calculate checksums for text and compare file signatures."),
    CatalogItem("TOOL-007", "Color Picker", "icon-ioc", "Platform Engineering", "Low", "Internal", "Out of scope", "REV-06", "Operational metadata", "Process and display", "Modal · S", "color-picker", "Convert colors between HEX, RGB and HSL."),
    CatalogItem("TOOL-008", "Text Compare", "icon-data", "Platform Engineering", "Low", "Confidential", "Out of scope", "REV-08", "Business records", "Process and display", "Modal · XXL", "text-compare", "Highlight differences between two blocks of text."),
    CatalogItem("TOOL-009", "URL Parser", "icon-utility", "Threat Intelligence", "Low", "Confidential", "Out of scope", "REV-05", "Business records", "Process and display", "Modal · M", "url-parser", "Separate a URL into its host, path and query fields."),
    CatalogItem("TOOL-010", "Base64", "icon-utility", "Platform Engineering", "Low", "Unclassified", "Pending", "REV-01", "Pending review", "Process and display", "Modal · S", "base64", "View text alongside its Base64 representation."),
    CatalogItem("TOOL-011", "List Builder", "icon-operations", "Threat Intelligence", "Unrated", "Confidential", "Out of scope", "REV-07", "List entries", "Process and display", "Modal · M", "list-builder", "Combine and clean lists before reviewing the results."),
    CatalogItem("TOOL-012", "Directory Lookup", "icon-directory", "Access Management", "High", "Confidential PII", "Out of scope", "REV-09", "Directory profiles", "Read and display", "Modal · M", "directory-lookup", "Look up a directory entry and review the associated contact details."),
    CatalogItem("APP-013", "Task Tracker", "icon-cases", "Service Operations", "Medium", "Internal", "Out of scope", "REV-02", "Operational metadata", "Read, update and store", "In-site page", "task-tracker", "Review open tasks by owner, priority and due date."),
    CatalogItem("APP-014", "Case Queue", "icon-cases", "Fraud Operations", "High", "Confidential PII", "In scope", "REV-14", "Case records", "Read, update and store", "In-site page", "case-queue", "Group cases by priority, review stage and assigned analyst."),
    CatalogItem("APP-015", "Review Desk", "icon-access", "Access Management", "Medium", "Confidential", "Out of scope", "REV-02", "Business records", "Read, update and store", "In-site page", "review-desk", "Review access decisions and record the outcome of a request."),
    CatalogItem("TOOL-016", "Password Generator", "password", "Access Management", "Medium", "Confidential", "Out of scope", "REV-06", "Generated credentials", "Generate and display", "Modal · S", "password", "Generate cryptographically secure passwords with configurable length and character sets."),
    CatalogItem("TOOL-017", "Defang / Refang", "fang", "Threat Intelligence", "Low", "Confidential", "Out of scope", "REV-01", "Business records", "Process and display", "Modal · M", "fang", "Safely defang or re-fang URLs and IPs for sharing in reports and tickets."),
    CatalogItem("TOOL-018", "Regex Tester", "regex", "Detection Engineering", "Low", "Confidential", "Out of scope", "REV-08", "Business records", "Process and display", "Modal · M", "regex", "Test regular expressions against sample text and see highlighted matches instantly."),
    CatalogItem("TOOL-019", "Indicator List", "icon-ioc", "Threat Intelligence", "Medium", "Confidential", "Out of scope", "REV-03", "Business records", "Process and display", "Modal · M", "indicator-list", "Group indicators by type and remove duplicate entries."),
    CatalogItem("TOOL-020", "Report Extractor", "icon-data", "Threat Intelligence", "Medium", "Confidential", "Out of scope", "REV-12", "Business records", "Process and display", "Modal · M", "report-extractor", "Collect references and dates from an intelligence report."),
    CatalogItem("TOOL-021", "Indicator Notes", "icon-ioc", "Threat Intelligence", "Medium", "Confidential", "Out of scope", "REV-02", "Business records", "Process and display", "Modal · M", "indicator-notes", "Organize source references and review dates for each indicator."),
    CatalogItem("TOOL-022", "Event Timeline", "icon-detection", "Detection Engineering", "Medium", "Confidential", "Out of scope", "REV-11", "Business records", "Process and display", "Modal · XXL", "event-timeline", "Arrange sample events by timestamp to review their sequence."),
    CatalogItem("TOOL-023", "Rule Review", "icon-detection", "Detection Engineering", "Medium", "Confidential", "Out of scope", "REV-01", "Business records", "Process and display", "Modal · M", "rule-review", "Track detection rule owners, revisions and review notes."),
    CatalogItem("TOOL-024", "Distribution Lists", "icon-directory", "Access Management", "Medium", "Confidential PII", "Out of scope", "REV-05", "Directory profiles", "Read and display", "Modal · M", "distribution-lists", "Check the owners and members of a mailing list."),
    CatalogItem("APP-025", "Access Requests", "icon-access", "Access Management", "High", "Confidential", "Out of scope", "REV-12", "Access requests", "Read, update and store", "In-site page", "access-requests", "Review pending requests and their approval status."),
    CatalogItem("TOOL-026", "Role Comparison", "icon-access", "Access Management", "Medium", "Internal", "Out of scope", "REV-07", "Operational metadata", "Process and display", "Modal · XL", "role-comparison", "Compare the entitlements granted by two sample roles."),
    CatalogItem("APP-027", "Incident Timeline", "icon-cases", "Incident Response", "Medium", "Confidential PII", "Out of scope", "REV-09", "Case records", "Read, update and store", "In-site page", "incident-timeline", "Review case milestones and supporting notes in time order."),
    CatalogItem("TOOL-028", "Case Summary", "icon-cases", "Incident Response", "Medium", "Confidential PII", "Out of scope", "REV-04", "Case records", "Process and display", "Modal · L", "case-summary", "Prepare a concise summary from incident notes."),
    CatalogItem("TOOL-029", "Evidence Index", "icon-cases", "Incident Response", "Medium", "Confidential PII", "Pending", "REV-11", "Evidence references", "Import and inspect", "Modal · L", "evidence-index", "Organize case references and record their review status."),
    CatalogItem("TOOL-030", "Shift Handoff", "icon-operations", "Incident Response", "Medium", "Confidential", "Out of scope", "REV-06", "Business records", "Process and display", "Modal · M", "shift-handoff", "Collect open items and next actions for the incoming shift."),
    CatalogItem("TOOL-031", "Severity Guide", "icon-cases", "Incident Response", "Low", "Internal", "Out of scope", "REV-01", "Operational metadata", "Read and display", "Modal · M", "severity-guide", "Compare reported impact with the incident severity scale."),
    CatalogItem("TOOL-032", "Response Checklist", "icon-cases", "Incident Response", "Medium", "Confidential", "Out of scope", "REV-08", "Business records", "Process and display", "Modal · M", "response-checklist", "Track completed tasks and pending review items for a case."),
    CatalogItem("TOOL-033", "Incident Brief", "icon-reports", "Incident Response", "Medium", "Confidential PII", "Out of scope", "REV-03", "Incident records", "Process and display", "Modal · L", "incident-brief", "Assemble an update for incident stakeholders."),
    CatalogItem("TOOL-034", "Lessons Learned", "icon-reports", "Incident Response", "Medium", "Confidential", "Out of scope", "REV-10", "Business records", "Process and display", "Modal · M", "lessons-learned", "Group follow-up tasks by owner after an incident review."),
    CatalogItem("APP-035", "Dispute Tracker", "icon-fraud", "Fraud Operations", "High", "Confidential PII", "In scope", "REV-12", "Payment account data", "Read, update and store", "In-site page", "dispute-tracker", "Review dispute status and upcoming response dates."),
    CatalogItem("TOOL-036", "Referral Summary", "icon-fraud", "Fraud Operations", "Medium", "Confidential PII", "Out of scope", "REV-07", "Referral records", "Process and display", "Modal · M", "referral-summary", "Summarize referrals by channel and review outcome."),
    CatalogItem("TOOL-037", "Case Comparison", "icon-fraud", "Fraud Operations", "Medium", "Confidential PII", "In scope", "REV-02", "Case records", "Process and display", "Modal · XL", "case-comparison", "Compare case metadata and analyst notes side by side."),
    CatalogItem("TOOL-038", "Currency Formatter", "icon-utility", "Fraud Operations", "Low", "Internal", "Out of scope", "REV-09", "Operational metadata", "Process and display", "Modal · S", "currency-formatter", "Display amounts with consistent currency and number formats."),
    CatalogItem("TOOL-039", "Duplicate Finder", "icon-data", "Fraud Operations", "Medium", "Confidential PII", "Pending", "REV-04", "Case records", "Import and inspect", "Modal · M", "duplicate-finder", "Identify duplicate entries in a sample case export."),
    CatalogItem("TOOL-040", "Outcome Report", "icon-reports", "Fraud Operations", "Medium", "Confidential", "Out of scope", "REV-11", "Business records", "Process and display", "Modal · M", "outcome-report", "Compare case resolution totals across reporting periods."),
    CatalogItem("TOOL-041", "YAML Viewer", "icon-data", "Platform Engineering", "Medium", "Confidential", "Out of scope", "REV-03", "Business records", "Process and display", "Modal · L", "yaml-viewer", "Inspect nested configuration values in a structured view."),
    CatalogItem("TOOL-042", "UUID Generator", "icon-utility", "Platform Engineering", "Low", "Internal", "Out of scope", "REV-10", "Operational metadata", "Generate and display", "Modal · S", "uuid-generator", "Create unique identifiers for sample records."),
    CatalogItem("TOOL-043", "Schema Viewer", "icon-data", "Platform Engineering", "Low", "Internal", "Out of scope", "REV-05", "Operational metadata", "Process and display", "Modal · M", "schema-viewer", "Review field names, types and required values."),
    CatalogItem("APP-044", "Release Calendar", "icon-operations", "Platform Engineering", "Medium", "Internal", "Out of scope", "REV-12", "Operational metadata", "Read, update and store", "In-site page", "release-calendar", "Check scheduled deployments and maintenance periods."),
    CatalogItem("APP-045", "Service Catalog", "icon-operations", "Platform Engineering", "Medium", "Internal", "Out of scope", "REV-07", "Operational metadata", "Read and display", "In-site page", "service-catalog", "Review service owners and support schedules."),
    CatalogItem("APP-046", "Shift Planner", "icon-operations", "Service Operations", "Medium", "Confidential PII", "Out of scope", "REV-09", "Staffing records", "Read, update and store", "In-site page", "shift-planner", "Compare shift assignments and planned coverage."),
    CatalogItem("TOOL-047", "On-call Roster", "icon-operations", "Service Operations", "Medium", "Confidential PII", "Pending", "REV-04", "Directory profiles", "Read and display", "Modal · M", "on-call-roster", "Find the scheduled contact for each service."),
    CatalogItem("TOOL-048", "Issue Submission", "icon-operations", "Service Operations", "Medium", "Confidential", "Out of scope", "REV-11", "Business records", "Process and display", "Modal · M", "issue-submission", "Prepare a support ticket with reproduction notes."),
    CatalogItem("TOOL-049", "Weekly Digest", "icon-reports", "Service Operations", "Low", "Internal", "Out of scope", "REV-06", "Operational metadata", "Process and display", "Modal · M", "weekly-digest", "Summarize the past week’s service activity."),
    CatalogItem("TOOL-050", "Coverage Report", "icon-reports", "Service Operations", "Medium", "Internal", "Out of scope", "REV-01", "Operational metadata", "Process and display", "Modal · M", "coverage-report", "Compare planned staffing against shift requirements."),
    CatalogItem("TOOL-051", "Queue Trends", "icon-reports", "Service Operations", "Medium", "Internal", "Out of scope", "REV-08", "Operational metadata", "Process and display", "Modal · M", "queue-trends", "Track changes in workload across teams."),
    CatalogItem("APP-052", "Service Review", "icon-reports", "Service Operations", "Medium", "Internal", "Out of scope", "REV-03", "Operational metadata", "Read, update and store", "In-site page", "service-review", "Review response times and service goals for the month."),
)
INDEX = {item.number: item for item in CATALOG}
SEEDS = (
    ("Detection Engineering", "icon-detection", "Build and refine detection rules and review event data.", [1, 2, 3, 5, 8, 10, 12, 13], "Investigator", [1, 2, 3, 8, 13], [0, 168, 25, 63, 70, 147, 143, 164, 119, 222, 271]),
    ("Investigations", "icon-ioc", "Review indicators and coordinate investigation timelines.", [2, 4, 6, 7, 9, 14, 17, 18, 19, 27, 28, 29, 30, 31, 32, 33, 34], "Responder", [2, 6, 9, 14, 27, 28, 29, 17, 18, 30], [22, 25, 38, 85, 94, 117, 155, 187, 208]),
    ("Operations", "icon-operations", "Coordinate shifts, respond to cases and track handoffs.", [1, 3, 4, 7, 11, 12, 14], "Analyst", [1, 3, 11, 12, 14], [87, 0, 46, 75, 111, 132, 16, 2, 293]),
    ("Fraud Review", "icon-fraud", "Review referrals, disputes and case outcomes.", [2, 3, 5, 8, 12, 13, 14], "Reviewer", [2, 12, 13, 14], [86, 168, 92, 22, 126, 3, 10, 101, 266, 301]),
    ("Data Services", "icon-data", "Maintain shared data formats, mappings and reports.", [1, 2, 4, 7, 8, 10, 11], "Data analyst", [1, 2, 4, 8, 11], [45, 91, 94, 117, 143, 4, 11, 318]),
    ("Platform Support", "icon-utility", "Maintain platform services and coordinate releases.", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48], "Support", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40], [56, 31, 78, 127, 146, 192, 215, 271, 294, 347, 360, 375]),
    ("Case Management", "icon-cases", "Organize case work and follow up on outstanding reviews.", [2, 3, 12, 13, 14, 15, 35, 36, 37, 39, 40, 51], "Case reviewer", [2, 12, 13, 14, 35, 36, 37], [34, 58, 87, 117, 13, 48, 41, 295, 363]),
)
TEAM_NAMES = [row[0] for row in SEEDS]
FIRST = "Riley Jamie Alex Taylor Sam Robin Parker Drew Jordan Skyler Blair Jesse Cameron Devon Hayden Morgan Sage Andrea Quinn Jules".split()
LAST = "Chen Cruz Morgan Park Rivera Brooks Patel Santos Wright Gray Tran Khan Diaz Jones Ali Ross Martin James Reed Yang".split()
NAMES = [f"{first} {last}" for first in FIRST for last in LAST]
NAMES[18] = "Avery Quinn"
ADMIN_IDS = (18, 43, 246)
ANALYST_ID, MANAGER_ID = 25, 0
REGIONS = ["NAM", "LATAM", "EUR", "APAC", "ALL"]


def account_id(n):
    return f"USR-{n + 1:04}"


def fresh_state():
    directory = []
    for n, (name, mark, description, items, role, grants, members) in enumerate(SEEDS, 1):
        rid = n * 2
        roles = [
            {"id": f"ROLE-{rid - 1:04}", "name": role, "grants": grants.copy()},
            {"id": f"ROLE-{rid:04}", "name": "Reporting",
             "grants": [i for i in items if i in (2, 3, 8, 11, 40, 44, 51)]},
        ]
        roster = []
        for i, person in enumerate(members):
            assigned = [] if i in (0, len(members) - 1) else [r["id"] for r in roles[:2 if i == 2 else 1]]
            roster.append(dict(id=person, manager=i == 0, roles=assigned))
        directory.append(dict(id=f"TEAM-{n:02}", name=name, slug=slugify(name), description=description,
                              mark=mark, roles=roles, items=items.copy(), roster=roster, sample=True))
    return dict(version=0, teams=directory, admins=list(ADMIN_IDS), blocked=[], regions={}, names={}, keys={},
                favorites={"25": [1, 3, 13, 17], "0": [1, 14, 2, 3, 13], "168": [1, 2]}, changes=[], nextTeam=7, nextRole=14)


def member(team, person):
    return next((m for m in team["roster"] if m["id"] == person), None)


def manages(team, person):
    return bool((member(team, person) or {}).get("manager"))


def grants(team, person):
    m = member(team, person)
    if not m:
        return {}
    if m["manager"]:
        return {item: ["Manager"] for item in team["items"]}
    out = {}
    for role in team["roles"]:
        if role["id"] in m["roles"]:
            for item in role["grants"]:
                if item in team["items"]:
                    out.setdefault(item, []).append(role["name"])
    return out


def access(state, person, scope=None):
    if person in state["blocked"]:
        return {}
    out = {item: ["Site admin"] for item in INDEX} if scope is None and person in state["admins"] else {}
    for t in state["teams"] if scope is None else [scope]:
        for item, roles in grants(t, person).items():
            out.setdefault(item, []).extend(t["name"] + " · " + role for role in roles)
    return out


def region(n):
    return "EUR" if n == 168 else "NAM" if n == 0 else REGIONS[n % 5]
