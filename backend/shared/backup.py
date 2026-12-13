"""Offline workspace snapshots. Caller must stop all writers before either operation."""
from contextlib import closing
import hashlib
import json
from pathlib import Path
import re
import shutil
import sqlite3
import tempfile
from uuid import uuid4


def copy_db(source, target):
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as src:
        with closing(sqlite3.connect(target)) as dst:
            src.backup(dst)
            if dst.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise ValueError("Database integrity check failed")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def snapshot(workspace, destination, workspace_id):
    workspace, destination = Path(workspace).resolve(), Path(destination).resolve()
    if not workspace_id or destination.exists() or destination.is_relative_to(workspace):
        raise ValueError("Invalid snapshot destination or identity")
    destination.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(dir=destination.parent))
    try:
        entries = {}
        for source in sorted((workspace / "services").glob("*/service.db")):
            if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", source.parent.name) or source.resolve() != source:
                raise ValueError("Invalid service database path")
            name = source.parent.name
            target = stage / (name + ".db")
            copy_db(source, target)
            entries[name] = digest(target)
        if not entries:
            raise ValueError("No service databases")
        (stage / "manifest.json").write_text(json.dumps({"format": 1, "workspace_id": workspace_id, "services": entries}), encoding="utf-8")
        stage.rename(destination)
    finally:
        if stage.exists():
            shutil.rmtree(stage)


def restore_to_new_workspace(snapshot_dir, destination, workspace_id):
    """Never overwrite live data; host must validate and adopt restored workspace."""
    source, destination = Path(snapshot_dir).resolve(), Path(destination).resolve()
    if destination.exists() or destination.is_relative_to(source):
        raise ValueError("Restore destination must be new")
    manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
    if manifest["format"] != 1 or not workspace_id or manifest["workspace_id"] != workspace_id:
        raise ValueError("Snapshot identity mismatch")
    entries = manifest["services"]
    if not isinstance(entries, dict) or not entries:
        raise ValueError("Invalid manifest")
    destination.parent.mkdir(parents=True, exist_ok=True)
    stage = Path(tempfile.mkdtemp(dir=destination.parent))
    try:
        for name, expected in entries.items():
            if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", name):
                raise ValueError("Invalid service name")
            db = source / (name + ".db")
            if db.is_symlink() or digest(db) != expected:
                raise ValueError("Snapshot checksum mismatch")
            target = stage / "services" / name / "service.db"
            target.parent.mkdir(parents=True)
            copy_db(db, target)
        stage.rename(destination)
    finally:
        if stage.exists():
            shutil.rmtree(stage)
