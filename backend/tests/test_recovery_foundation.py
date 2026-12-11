import sqlite3
from contextlib import closing
import pytest
from shared.migrate import upgrade
from shared.backup import snapshot, restore_to_new_workspace
from shared.diagnostic_queue import DiagnosticQueue
from shared.diagnostics import report


def test_migrations_and_snapshot(tmp_path):
    workspace = tmp_path / "live"
    for service in ("production", "inventory"):
        path = workspace / "services" / service
        upgrade(service, path)
        upgrade(service, path)
        with closing(sqlite3.connect(path / "service.db")) as db:
            assert db.execute("SELECT version_num FROM alembic_version").fetchone()[0] == "0003_inventory_catalog"
            tables = {name for (name,) in db.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
            assert ('catalog_items' in tables) == (service == 'inventory')
    backup = tmp_path / "backup"
    snapshot(workspace, backup, "w")
    restored = tmp_path / "restored"
    restore_to_new_workspace(backup, restored, "w")
    assert (restored / "services/inventory/service.db").exists()
    with pytest.raises(ValueError):
        restore_to_new_workspace(backup, restored, "w")
    with pytest.raises(ValueError):
        restore_to_new_workspace(backup, tmp_path / "wrong", "other")
    (backup / "production.db").write_bytes(b"corrupt")
    with pytest.raises(ValueError):
        restore_to_new_workspace(backup, tmp_path / "corrupt", "w")
    assert not (tmp_path / "corrupt").exists()


def test_diagnostics_survive_restart(tmp_path):
    path = tmp_path / "diagnostics.db"
    queue = DiagnosticQueue(path)
    assert report(queue, "production", "HEALTH_FAILED")
    class Offline:
        def enqueue(self, event):
            raise OSError("offline")
    assert queue.flush(Offline()) == 0
    events = []
    class Online:
        def enqueue(self, event):
            events.append(event)
    queue = DiagnosticQueue(path)
    assert queue.flush(Online()) == 1
    assert queue.flush(Online()) == 0
    assert events[0].code == "HEALTH_FAILED"
