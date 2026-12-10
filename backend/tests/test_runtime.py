from runtime import Runtime
from shared.backup import restore_to_new_workspace


def test_runtime_start_backup_restart(tmp_path):
    runtime = Runtime(tmp_path / "live", "w", ["production"], interval=0.1)
    runtime.start()
    try:
        first = runtime.router.call("production.health")["generation"]
        runtime.backup(tmp_path / "backup")
        assert runtime.router.call("production.health")["generation"] != first
        restore_to_new_workspace(tmp_path / "backup", tmp_path / "restored", "w")
        assert (tmp_path / "restored/services/production/service.db").exists()
    finally:
        runtime.close()
    assert runtime.monitor is None
