"""One deterministic, read-only set of fictional executions for the preview.

Rows use compact integer references. Only the site report gets the full series.
Historical team attribution stays fixed when the demo roster changes.
"""
from collections import defaultdict
from functools import lru_cache
from math import cos

from .preview_catalog import INDEX, NAMES


@lru_cache(maxsize=1)
def history():
    seed = 942603

    def random():
        nonlocal seed
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        return seed / 4294967296

    def pick(n):
        return int(random() * n)

    def choose(weights):
        r = random() * sum(weights)
        for i, value in enumerate(weights):
            r -= value
            if r < 0:
                return i
        return len(weights) - 1

    days = []
    for day in range(180):
        factor = [.56, 1.09, 1.16, 1.02, 1.08, .86, .6][(day - 178) % 7]
        demand = 1 + day / 300 + .12 * cos(day * .67) + (.49 if day == 171 else 0)
        runs = int((80 + random() * 39) * factor * demand + .5)
        requests = int((268 + random() * 69) * (.3 + .7 * factor) * demand + .5)
        tools, api = [], []
        for _ in range(runs):
            user = int(random() ** 1.7 * (170 + day))
            tool = choose([24, 19, 15, 11, 9, 8, 7, 6, 5, 4, 3, 3])
            grants = [user % 7]
            if (user + tool) % 6 == 0:
                grants.append((user + 2) % 7)
            tools.append([pick(86400), user, tool + 1, grants, int(random() < .018), 22 + pick(409), 0])
        for _ in range(requests):
            op = choose([26, 19, 14, 10, 8, 6, 5])
            incident = day == 172 and op == 1
            code = [400, 403, 429, 500, 503][pick(5)] if random() < (.245 if incident else .008 + .001 * op) else 200
            api.append([pick(86400), op, choose([25, 14, 13, 10, 8, 3]), code,
                        18 + int(random() ** 3 * (155 + op * 34)) + (390 if incident else 0)])
        days.append((tools, sorted(api, key=lambda e: -e[0])))

    teams, accounts = defaultdict(list), defaultdict(list)
    for day, (events, requests) in enumerate(days):
        count = int(len(events) * (.16 + .22 * random()) + .5)
        for _ in range(count):
            user, app = pick(170 + day), [14, 13, 15][pick(3)]
            second, action = pick(86400), 1 + pick(3)
            events.append([second, user, app, [user % 7], int(random() < .035), 45 + pick(740), action])
        events.sort(key=lambda e: -e[0])
        for i, (sec, user, item, grant, fail, ms, action) in enumerate(events):
            row = dict(day=day, second=sec, item=item, kind="App" if action else "Tool",
                       id=f"EVT-{day+1:03}-{i+1:04}", text=INDEX[item].title,
                       outcome="Failed" if fail else "Success", teams=grant)
            accounts[user].append(row)
            if not action and day >= 90:
                for team in grant:
                    teams[f"TEAM-{team+1:02}"].append(
                        dict(day=day, actor=user, tool=row["text"], failed=bool(fail)))
        for i, (sec, op, client, code, _) in enumerate(requests):
            if client < 2 and not (code == 400 and i % 2 == 0):
                user = (sec + 17 * i) % 260
                accounts[user].append(dict(day=day, second=sec, item=None, kind="API",
                                           id=f"REQ-{day+1:03}-{i+1:04}", text=OPERATIONS[op],
                                           outcome="Failed" if code >= 400 else "Success", teams=[]))
    for person in range(len(NAMES)):
        records = accounts[person]
        for day in {e["day"] for e in records}:
            records.append(dict(day=day, second=25100 + person, item=None, kind="Account",
                                text="Signed in", id=f"AUTH-{person}-{day}", outcome="Success", teams=[]))
        records.sort(key=lambda r: (-r["day"], -r["second"]))
    return days, teams, accounts


OPERATIONS = ["Directory lookup", "Case updates", "Group membership", "Report export",
              "Team lookup", "Catalog sync", "Activity summary"]
