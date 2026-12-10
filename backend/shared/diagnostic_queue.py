"""Durable local handoff to the existing Suite SDK sink, not a new enrollment."""
import sqlite3
from contextlib import closing
from pathlib import Path
from uuid import UUID
from .diagnostics import Diagnostic, SERVICES, CODES


class DiagnosticQueue:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self.connect()) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS diagnostics (event_id TEXT PRIMARY KEY, service TEXT NOT NULL, code TEXT NOT NULL)")

    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.execute("PRAGMA synchronous=FULL")
        return db

    def enqueue(self, event: Diagnostic):
        if event.service not in SERVICES or event.code not in CODES:
            raise ValueError("Unsupported diagnostic")
        identifier = str(UUID(event.event_id))
        with closing(self.connect()) as db, db:
            db.execute("INSERT OR IGNORE INTO diagnostics VALUES (?, ?, ?)", (identifier, event.service, event.code))

    def flush(self, sink, limit=100):
        if not 1 <= limit <= 1000:
            raise ValueError("Invalid batch size")
        if sink is None:
            return 0
        with closing(self.connect()) as db:
            rows = db.execute("SELECT event_id, service, code FROM diagnostics ORDER BY rowid LIMIT ?", (limit,)).fetchall()
        count = 0
        for row in rows:
            try:
                sink.enqueue(Diagnostic(*row))
            except Exception:
                break
            with closing(self.connect()) as db, db:
                db.execute("DELETE FROM diagnostics WHERE event_id=?", (row[0],))
            count += 1
        return count
