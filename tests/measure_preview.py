"""Measure warm local preview requests. Run from the directory containing manage.py."""

import json
import os
import sys
from pathlib import Path
from statistics import median
from time import perf_counter


def measure(client, path, repeats=21):
    def get():
        response = client.get(path)
        if response.status_code != 200:
            raise RuntimeError(f"{path} returned {response.status_code}")
        return response

    size = len(get().content)  # Warm the template loader before timing.
    timings = []
    for _ in range(repeats):
        start = perf_counter()
        get()
        timings.append((perf_counter() - start) * 1000)
    return {"html_bytes": size, "samples": repeats, "median_ms": round(median(timings), 2)}


def main():
    # Use only the generated design preview. Accept no endpoint or credential.
    root = Path(__file__).resolve().parents[1]
    sys.path.insert(0, str(root))
    os.environ["DJANGO_SETTINGS_MODULE"] = "mocktools.preview_settings"
    import django

    django.setup()
    from django.test import Client

    normal = Client(HTTP_HOST="localhost")
    admin = Client(HTTP_HOST="localhost")
    if admin.get("/demo/view/admin/").status_code != 302:
        raise RuntimeError("Could not select the sample admin view.")
    routes = {
        "login": (normal, "/"),
        "tools": (normal, "/dashboard/"),
        "teams": (normal, "/demo/teams/"),
        "adminTools": (admin, "/dashboard/"),
        "analytics": (admin, "/demo/analytics/"),
        "logs": (admin, "/demo/activity/"),
        "users": (admin, "/demo/users/"),
    }
    results = {name: measure(*args) for name, args in routes.items()}
    print(json.dumps({"python": sys.version.split()[0], "django": django.get_version(), "routes": results}, indent=2))


if __name__ == "__main__":
    main()
