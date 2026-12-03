"""Vercel Python Serverless Function entrypoint wrapping AgriPulseHandler."""

from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app import AgriPulseHandler
from server.config import DB_PATH
from server.db import init_db

init_db()


class handler(AgriPulseHandler):
    """Vercel serverless HTTP handler preserving all AgriPulse routes and static assets."""

    def _ensure_ready(self) -> None:
        if not DB_PATH.exists():
            init_db()

    def do_GET(self) -> None:
        self._ensure_ready()
        super().do_GET()

    def do_POST(self) -> None:
        self._ensure_ready()
        super().do_POST()

    def do_PUT(self) -> None:
        self._ensure_ready()
        super().do_PUT()

    def do_DELETE(self) -> None:
        self._ensure_ready()
        super().do_DELETE()
