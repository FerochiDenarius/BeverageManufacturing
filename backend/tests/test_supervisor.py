import pytest
from supervisor.discovery import Discovery, Endpoint
from supervisor.manager import Supervisor


def test_stale_generation_cannot_withdraw_replacement():
    registry = Discovery()
    registry.publish(Endpoint("production", 12345, "old"))
    registry.publish(Endpoint("production", 12346, "new"))
    registry.withdraw("production", "old")
    assert registry.resolve("production").port == 12346


def test_lifecycle_and_recovery(tmp_path):
    supervisor = Supervisor(tmp_path, "test-workspace")
    try:
        first = supervisor.start("production")
        assert supervisor.discovery.resolve("production") == first
        with pytest.raises(RuntimeError):
            supervisor.start("production")
        supervisor.children["production"].process.kill()
        supervisor.children["production"].process.wait(timeout=5)
        assert supervisor.poll()["production"] == "restarted"
        assert supervisor.discovery.resolve("production").generation != first.generation
    finally:
        supervisor.close()
    with pytest.raises(KeyError):
        supervisor.discovery.resolve("production")


def test_invalid_service_name(tmp_path):
    supervisor = Supervisor(tmp_path, "test-workspace")
    with pytest.raises(ValueError):
        supervisor.start("../other")
    supervisor.close()


def test_failed_replacement_retries_until_recovered(tmp_path, monkeypatch):
    supervisor = Supervisor(tmp_path, "test-workspace")
    try:
        first = supervisor.start("production")
        process = supervisor.children["production"].process
        process.kill()
        process.wait(timeout=5)

        def failed_start(name):
            raise OSError(f"Temporary failure starting {name}")

        with monkeypatch.context() as context:
            context.setattr(supervisor, "start", failed_start)
            assert supervisor.poll() == {"production": "retry-pending"}
            with pytest.raises(KeyError):
                supervisor.discovery.resolve("production")
        assert supervisor.poll() == {"production": "restarted"}
        assert supervisor.discovery.resolve("production").generation != first.generation
        supervisor.stop("production")
        assert supervisor.poll() == {}
    finally:
        supervisor.close()
