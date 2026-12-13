"""Trusted discovery routing for explicitly registered internal operations."""
from dataclasses import dataclass
import httpx
from fastapi import HTTPException
from supervisor.discovery import Discovery


@dataclass(frozen=True)
class Route:
    service: str
    path: str
    method: str = "GET"


class InternalRouter:
    def __init__(self, discovery: Discovery, credentials: dict[str, str],
                 routes: dict[str, Route], transport=None):
        self.discovery = discovery
        self.credentials = credentials
        self.routes = dict(routes)
        self.transport = transport

    def call(self, operation: str, payload=None):
        route = self.routes.get(operation)
        if route is None:
            raise HTTPException(404, "Unknown operation")
        if not route.path.startswith("/") or route.path.startswith("//") or any(
            c in route.path for c in ("?", "#", "\\")
        ):
            raise HTTPException(503, "Invalid internal route")
        try:
            endpoint = self.discovery.resolve(route.service)
            token = self.credentials[endpoint.generation]
            if not token:
                raise KeyError("Missing credential")
        except KeyError:
            raise HTTPException(503, "Service unavailable") from None
        try:
            with httpx.Client(timeout=3, trust_env=False, follow_redirects=False,
                              transport=self.transport) as client:
                data = {"json": payload} if route.method == "POST" else {}
                response = client.request(route.method, endpoint.url + route.path,
                                          headers={"Authorization": "Bearer " + token}, **data)
                if response.status_code != 200:
                    if route.method == "POST" and response.status_code in (400, 403, 404, 409, 422):
                        raise HTTPException(response.status_code, response.json().get("detail", "Request rejected"))
                    raise HTTPException(502, "Internal service rejected request")
                return response.json()
        except (httpx.HTTPError, ValueError):
            raise HTTPException(502, "Internal service unavailable") from None
