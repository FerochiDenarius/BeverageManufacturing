import httpx
import pytest
from shared.identity_transport import IdentityTransport

def test_identity_transport():
    calls = []
    def handle(request):
        assert request.url.host == "127.0.0.1"
        assert request.headers["Authorization"] == "Bearer " + "a"*64
        calls.append(request.url.path.rsplit("/", 1)[-1])
        if calls[-1] == "introspect":
            return httpx.Response(200, content=b"null", headers={"Content-Type": "application/json"})
        return httpx.Response(200, json={"token": "session"} if calls[-1] == "login" else {"ok": True})
    authority = IdentityTransport(8765, "a"*64, httpx.MockTransport(handle))
    assert authority.login("user", "password", "branch")["token"] == "session"
    assert authority.introspect("session") is None
    authority.logout("session")
    assert calls == ["login", "introspect", "logout"]

def test_redirect_rejected():
    calls = []
    def handle(request):
        calls.append(request.url)
        return httpx.Response(302, headers={"Location": "https://example.com"})
    authority = IdentityTransport(8765, "a"*64, httpx.MockTransport(handle))
    with pytest.raises(httpx.HTTPStatusError):
        authority.introspect("session")
    assert len(calls) == 1

@pytest.mark.parametrize("port", [0, 65536, True, "8765"])
def test_invalid_port(port):
    with pytest.raises(ValueError):
        IdentityTransport(port, "a"*64)
