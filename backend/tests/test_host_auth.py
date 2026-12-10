from fastapi.testclient import TestClient
from host_entry import host_app, INDUSTRY

class Authority:
    def login(self, username, password, branch_id):
        return {"token": "session"}
    def logout(self, token):
        pass
    def introspect(self, token):
        return {"workspace_id": token, "industry": INDUSTRY}

def test_gateway_auth():
    with TestClient(host_app("w", 8765, "secret", lambda: True, Authority())) as client:
        headers = {"Authorization": "Bearer secret"}
        payload = {"username": "user", "password": "password", "branchId": "branch"}
        assert client.post("/internal/auth/login", json=payload).status_code == 401
        assert client.post("/internal/auth/login", json=payload, headers=headers).json() == {"token": "session"}
        assert client.post("/internal/auth/introspect", json={"token": "w"}, headers=headers).status_code == 200
        assert client.post("/internal/auth/introspect", json={"token": "other"}, headers=headers).status_code == 503
        assert client.post("/internal/auth/logout", json={"token": "session"}, headers=headers).json() == {"ok": True}
