"""Service-owned SQLite storage, scoped to the supervisor's workspace."""
import os
import re
from pathlib import Path
from sqlalchemy import create_engine, event
from sqlalchemy.engine import URL


def service_engine(service: str, data_dir: Path | None = None):
    if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", service):
        raise ValueError("Invalid service name")
    if data_dir is None:
        raw = os.environ.get("YENKASA_DATA_DIR")
        if not raw or not os.environ.get("YENKASA_WORKSPACE_ID"):
            raise RuntimeError("Workspace configuration required")
        data_dir = Path(raw)
    directory = data_dir.resolve()
    if directory.name != service:
        raise ValueError("Data directory must belong to the named service")
    directory.mkdir(parents=True, exist_ok=True)
    engine = create_engine(URL.create("sqlite", database=str(directory / "service.db")),
                           connect_args={"timeout": 10})

    @event.listens_for(engine, "connect")
    def configure(connection, _):
        cursor = connection.cursor()
        try:
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=10000")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA synchronous=FULL")
        finally:
            cursor.close()

    return engine
