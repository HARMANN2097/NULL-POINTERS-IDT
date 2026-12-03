"""Main HTTP server entry point for AgriPulse."""

import argparse
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
import re
from urllib.parse import urlparse

from server.api import ApiError, handle_api_request
from server.config import DEFAULT_HOST, DEFAULT_PORT, MAX_UPLOAD_BYTES, STATIC_DIR, UPLOAD_DIR
from server.db import init_db

SAFE_UPLOAD_NAME_RE = re.compile(r"^[a-f0-9]+\.(png|jpg|jpeg|webp|gif)$")


class AgriPulseHandler(BaseHTTPRequestHandler):
    """Serve static frontend assets, uploaded plant images, and REST JSON APIs."""

    server_version = "AgriPulse/1.0"

    def log_message(self, format: str, *args) -> None:
        """Keep HTTP access logs concise."""
        return

    def _extract_token(self) -> str | None:
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            return auth_header[7:].strip()
        cookie_header = self.headers.get("Cookie", "")
        if cookie_header:
            cookie = SimpleCookie()
            cookie.load(cookie_header)
            if "agripulse_session" in cookie:
                return cookie["agripulse_session"].value
        return None

    def _send_bytes(self, body: bytes, content_type: str, status: int = HTTPStatus.OK, extra_headers: dict | None = None) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _send_json(self, data: dict, status: int = HTTPStatus.OK, extra_headers: dict | None = None) -> None:
        body = json.dumps(data).encode("utf-8")
        self._send_bytes(body, "application/json; charset=utf-8", status, extra_headers)

    def _read_json_body(self) -> dict:
        raw_len = self.headers.get("Content-Length")
        if not raw_len:
            return {}
        try:
            length = int(raw_len)
        except ValueError as exc:
            raise ApiError(400, "Invalid Content-Length header.") from exc
        if length > MAX_UPLOAD_BYTES + 1_500_000:
            raise ApiError(413, "Request payload is too large.")
        raw = self.rfile.read(length)
        if not raw:
            return {}
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ApiError(400, "Invalid JSON request body.") from exc
        if not isinstance(parsed, dict):
            raise ApiError(400, "JSON body must be an object.")
        return parsed

    def _handle_api(self, method: str) -> None:
        try:
            body = self._read_json_body() if method in ("POST", "PUT", "PATCH") else None
            token = self._extract_token()
            status, payload, headers = handle_api_request(method, self.path, body, token)
            if isinstance(payload, bytes):
                ctype = headers.pop("Content-Type", "application/octet-stream")
                self._send_bytes(payload, ctype, status, headers)
            else:
                self._send_json(payload, status, headers)
        except ApiError as err:
            self._send_json({"error": err.message}, err.status)
        except Exception as exc:
            self._send_json({"error": f"Server error: {exc}"}, HTTPStatus.INTERNAL_SERVER_ERROR)

    def _serve_file(self, base_dir: Path, rel_path: str) -> None:
        target = (base_dir / rel_path).resolve()
        try:
            target.relative_to(base_dir.resolve())
        except ValueError:
            self._send_json({"error": "Forbidden path."}, HTTPStatus.FORBIDDEN)
            return
        if not target.is_file():
            self._send_json({"error": "File not found."}, HTTPStatus.NOT_FOUND)
            return
        mime, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".js":
            mime = "application/javascript; charset=utf-8"
        elif target.suffix == ".css":
            mime = "text/css; charset=utf-8"
        elif target.suffix == ".html":
            mime = "text/html; charset=utf-8"
        self._send_bytes(target.read_bytes(), mime or "application/octet-stream")

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/"):
            self._handle_api("GET")
            return

        if path.startswith("/uploads/"):
            filename = path[len("/uploads/") :]
            if not SAFE_UPLOAD_NAME_RE.match(filename):
                self._send_json({"error": "Invalid upload file reference."}, HTTPStatus.BAD_REQUEST)
                return
            self._serve_file(UPLOAD_DIR, filename)
            return

        if path.startswith("/static/"):
            self._serve_file(STATIC_DIR, path[len("/static/") :])
            return

        # Serve SPA shell for root and clean client routes
        self._serve_file(STATIC_DIR, "index.html")

    def do_POST(self) -> None:
        if self.path.startswith("/api/"):
            self._handle_api("POST")
        else:
            self._send_json({"error": "Unsupported POST path."}, HTTPStatus.NOT_FOUND)

    def do_PUT(self) -> None:
        if self.path.startswith("/api/"):
            self._handle_api("PUT")
        else:
            self._send_json({"error": "Unsupported PUT path."}, HTTPStatus.NOT_FOUND)

    def do_DELETE(self) -> None:
        if self.path.startswith("/api/"):
            self._handle_api("DELETE")
        else:
            self._send_json({"error": "Unsupported DELETE path."}, HTTPStatus.NOT_FOUND)


def run_server(host: str = DEFAULT_HOST, port: int = DEFAULT_PORT) -> None:
    """Initialize SQLite storage and run the AgriPulse web server."""
    init_db()
    server = ThreadingHTTPServer((host, port), AgriPulseHandler)
    print(f"AgriPulse running at http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping AgriPulse server.")
    finally:
        server.server_close()


def main() -> None:
    """Parse CLI arguments and launch or validate the application."""
    parser = argparse.ArgumentParser(description="AgriPulse Smart Irrigation & Plant Stress Monitoring server")
    parser.add_argument("--host", default=DEFAULT_HOST, help="Bind host")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="Bind port")
    parser.add_argument("--check", action="store_true", help="Initialize database and verify static files, then exit")
    args = parser.parse_args()

    init_db()
    if args.check:
        if not (STATIC_DIR / "index.html").exists():
            raise FileNotFoundError("Missing static/index.html")
        print("Backend database and static shell verified.")
        return

    run_server(host=args.host, port=args.port)


if __name__ == "__main__":
    main()
