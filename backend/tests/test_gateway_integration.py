import httpx
from gateway.main import attach_supervisor
from supervisor.manager import Supervisor


def test_real_gateway_routing(tmp_path):
    supervisor = Supervisor(tmp_path, "test-workspace")
    try:
        first = supervisor.start("production")
        router = attach_supervisor(supervisor)
        with httpx.Client(trust_env=False) as client:
            assert client.get(first.url + "/health").status_code == 401
        assert router.call("production.health")["generation"] == first.generation
        supervisor.children["production"].process.kill()
        supervisor.children["production"].process.wait(timeout=5)
        assert supervisor.poll()["production"] == "restarted"
        assert router.call("production.health")["generation"] != first.generation
        assert first.generation not in supervisor.credentials
    finally:
        supervisor.close()
