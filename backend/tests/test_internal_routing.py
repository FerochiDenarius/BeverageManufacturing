import httpx
import pytest
from fastapi import FastAPI, Request, HTTPException
from fastapi.testclient import TestClient
from shared.service_security import new_service_token, require_service_token
from supervisor.discovery import Discovery, Endpoint
from gateway.routing import InternalRouter, Route


def test_internal_authentication():
    token = new_service_token()
    app = FastAPI()

    @app.get("/internal")
    def internal(request: Request):
        require_service_token(request, token)
        return {"ok": True}

    client = TestClient(app)
    assert client.get("/internal").status_code == 401
    assert client.get("/internal", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.get("/internal", headers={"Authorization": "Bearer " + token}).status_code == 200


def test_dynamic_routing():
    discovery = Discovery()
    credentials = {"first": "one", "second": "two"}
    def handler(request):
        assert request.url.host == "127.0.0.1"
        assert request.headers["authorization"] == ("Bearer one" if request.url.port == 12345 else "Bearer two")
        return httpx.Response(200, json={"port": request.url.port})
    router = InternalRouter(discovery, credentials, {"health": Route("production", "/health")},
                            httpx.MockTransport(handler))
    with pytest.raises(HTTPException) as error:
        router.call("health")
    assert error.value.status_code == 503
    discovery.publish(Endpoint("production", 12345, "first"))
    assert router.call("health") == {"port": 12345}
    discovery.publish(Endpoint("production", 12346, "second"))
    assert router.call("health") == {"port": 12346}
    with pytest.raises(HTTPException) as error:
        router.call("http://example.com")
    assert error.value.status_code == 404
