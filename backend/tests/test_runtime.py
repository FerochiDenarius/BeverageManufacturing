from runtime import Runtime
from shared.backup import restore_to_new_workspace
from shared.delivery import publish
from shared.events import Outbox
from shared.storage import service_engine
from sqlalchemy.orm import Session


def test_runtime_start_backup_restart(tmp_path):
    runtime = Runtime(tmp_path / "live", "w", ["production"], interval=0.1)
    runtime.start()
    try:
        first = runtime.router.call("production.health")["generation"]
        engine = service_engine("production", tmp_path / "live/services/production")
        try:
            with Session(engine) as session, session.begin():
                event_id = publish(session, "w", "infrastructure.probe", {}, ["inventory"])
        finally:
            engine.dispose()
        runtime.backup(tmp_path / "backup")
        assert runtime.router.call("production.health")["generation"] != first
        restore_to_new_workspace(tmp_path / "backup", tmp_path / "restored", "w")
        restored_data = tmp_path / "restored/services/production"
        assert (restored_data / "service.db").exists()
        restored = service_engine("production", restored_data)
        try:
            with Session(restored) as session:
                assert session.get(Outbox, event_id).workspace_id == "w"
        finally:
            restored.dispose()
    finally:
        runtime.close()
    assert runtime.monitor is None
