from fastapi.testclient import TestClient
from host_entry import host_app, INDUSTRY

def test_host_health():
    ready = [False]
    with TestClient(host_app("workspace-a", 8765, "secret", lambda: ready[0])) as client:
        assert client.get("/health").status_code == 401
        headers = {"Authorization": "Bearer secret"}
        assert client.get("/health", headers=headers).status_code == 503
        ready[0] = True
        assert client.get("/health", headers=headers).json() == {
            "port": 8765, "workspaceId": "workspace-a", "industryId": INDUSTRY}
