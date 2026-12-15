"""Offline rendering comparison. From the preview root, run python tests/profile_render.py."""

import argparse
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CHECK = Path(__file__).resolve().parent / "render_check"
TYPES = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8", ".ttf": "font/ttf", ".svg": "image/svg+xml",
}


def resources(*, candidate=False):
    """Freeze a fresh fictional session. Serve its HTML only, never its cookie or routes."""
    sys.path.insert(0, str(ROOT))
    os.environ["DJANGO_SETTINGS_MODULE"] = "mocktools.preview_settings"
    import django

    django.setup()
    from django.test import Client

    client = Client(HTTP_HOST="127.0.0.1")
    pages = {}
    for route, marker in (("/", b'id="network-globe"'), ("/dashboard/", b'id="tools"')):
        response = client.get(route)
        if response.status_code != 200 or marker not in response.content:
            raise RuntimeError(f"Expected the sample preview at {route}.")
        name = "login" if route == "/" else "tools"
        pages[f"/{name}/"] = TYPES[".html"], response.content
        # Only the opt-in fixtures install the renderer adapters. Keep the
        # baseline HTML and the Django preview free of experimental scripts.
        trial = response.content.replace(
            b"</head>", b'<script type="module" src="/trial.js"></script></head>', 1
        )
        pages[f"/compare-{name}/"] = TYPES[".html"], trial

    for file in ("index.html", "check.js", "check.css", "trial.js", "globe-worker.js"):
        pages["/" if file == "index.html" else "/" + file] = (
            TYPES[Path(file).suffix], (CHECK / file).read_bytes()
        )
    pages["/remote/"] = TYPES[".html"], (CHECK / "remote.html").read_bytes()
    pages["/remote.js"] = TYPES[".js"], (CHECK / "remote.js").read_bytes()
    pages["/detail/"] = TYPES[".html"], (CHECK / "detail.html").read_bytes()
    if candidate:
        mime, index = pages["/"]
        pages["/"] = mime, index.replace(b'id="build">Baseline', b'id="build">Candidate', 1)
    # Only files needed by the two fixtures. The checkout itself is never a web root.
    static = ROOT / "static"
    assets = [
        "bootstrap/css/bootstrap.min.css", "bootstrap/js/bootstrap.bundle.min.js",
        "css/secops.css", "dashboard/tweaks.js", "dashboard/motion.js", "preview/frame.css", "preview/session.js",
        "dashboard/glyph-batch.js",
        "preview/tools.js", "preview/tools.css", "soctools_login/soctools.css",
        "soctools_login/soctools.js", "soctools_login/geography.js", "soctools_login/routes.js",
        "soctools_login/sphere.js",
        "soctools_login/vendor/d3-7.9.0.min.js", "soctools_login/vendor/topojson-client-3.1.0.min.js",
        "soctools_login/fonts/PublicSans-Regular.ttf", "soctools_login/fonts/PublicSans-Semibold.ttf",
    ]
    assets += [f"ascendancy/{name}.svg" for name in (
        "aegis", "ascendancy", "atlas-full", "atlas", "conduit", "favicon",
        "holocron", "logo-dark", "oryn", "waypoint", "wellspring",
    )]
    for name in assets:
        # The test server substitutes only these modules, at their original
        # URLs so imports in the main thread and the worker stay consistent.
        asset = static / name
        if candidate and name in {"dashboard/motion.js", "dashboard/tweaks.js", "soctools_login/soctools.js"}:
            asset = CHECK.parent / "render_audit" / "candidate" / "static" / name
        pages["/static/" + name] = TYPES[asset.suffix], asset.read_bytes()
    return pages


class CheckHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        host, port = self.server.server_address
        if self.headers.get("Host") != f"{host}:{port}":
            self.send_error(400)
            return
        resource = self.server.pages.get(urlsplit(self.path).path)
        if resource is None:
            self.send_error(404)
            return
        mime, content = resource
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        fonts = "font-src data:; " if urlsplit(self.path).path == "/detail/" else ""
        self.send_header("Content-Security-Policy", fonts + "default-src 'self'; script-src 'self' 'unsafe-inline'; "
                         "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; "
                         "worker-src 'self'; "
                         "frame-ancestors 'self'; form-action 'none'; object-src 'none'; base-uri 'none'")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(content)

    def log_message(self, *args):
        pass  # No request log or profile collection.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765, help="Loopback port (default 8765)")
    parser.add_argument("--candidate", action="store_true",
                        help="Try revised frame timing, Wireframe and wave math in the profiler only.")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Choose a port between 0 and 65535.")
    pages = resources(candidate=args.candidate)
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), CheckHandler)
    except OSError as exc:
        parser.error(f"{exc}. Try --port 0 to choose a free port.")
    with server:
        server.pages = pages
        print("Candidate" if args.candidate else "Baseline", flush=True)
        print(f"Open http://127.0.0.1:{server.server_port}/ in the browser to compare. Ctrl+C stops the check.",
              flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
