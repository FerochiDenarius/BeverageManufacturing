"""Development entry point for the Suite-owned Beverage runtime."""
import json
import os
from pathlib import Path
import socket
import sys
from threading import Event, Thread

from fastapi import FastAPI, Request, HTTPException
from pydantic import BaseModel, Field
import httpx
from shared.identity_transport import IdentityTransport
import uvicorn

from runtime import Runtime
from gateway.main import CATALOG_PERMISSIONS
from shared.authorization import authorize
from shared.host_identity import HostIdentityAuthority
from shared.service_security import require_service_token

INDUSTRY = "BEVERAGE_WATER_MANUFACTURING"
SERVICES = ("business", "production", "quality", "inventory", "sales",
            "distribution", "finance", "reporting", "synchronization")


class LoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=320)
    password: str = Field(min_length=1, max_length=1024)
    branchId: str = Field(default='', max_length=36)

class OwnerLoginPayload(BaseModel):
    username: str = Field(min_length=1, max_length=320)
    password: str = Field(min_length=1, max_length=1024)

class SessionPayload(BaseModel):
    token: str = Field(min_length=1, max_length=128)

class DeviceActivationPayload(SessionPayload):
    enrollmentToken: str = Field(default='', max_length=4096)

class OperationSessionPayload(SessionPayload):
    branchId: str = Field(default='', max_length=36)

class CatalogRequest(BaseModel):
    branchId: str = Field(min_length=1, max_length=36)
    payload: dict


def host_app(workspace_id, port, token, ready, authority=None, router=None):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health(request: Request):
        require_service_token(request, token)
        from fastapi import HTTPException
        if not ready():
            raise HTTPException(503, "Runtime unavailable")
        return {"port": port, "workspaceId": workspace_id, "industryId": INDUSTRY}

    def forward(request, operation):
        require_service_token(request, token)
        if authority is None or not ready():
            raise HTTPException(503, "Identity authority unavailable")
        try:
            return operation()
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            raise HTTPException(status if status in (400, 401, 403, 409, 422, 429) else 503,
                                "Authentication request rejected") from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Identity authority unavailable") from None

    @app.post("/internal/auth/login")
    def login(payload: LoginPayload, request: Request):
        return forward(request, lambda: authority.login(payload.username, payload.password, payload.branchId))

    @app.post("/internal/auth/owner-login")
    def owner_login(payload: OwnerLoginPayload, request: Request):
        return forward(request, lambda: authority.owner_login(payload.username, payload.password))

    @app.post("/internal/auth/logout")
    def logout(payload: SessionPayload, request: Request):
        def operation():
            authority.logout(payload.token)
            return {"ok": True}
        return forward(request, operation)

    @app.post("/internal/auth/introspect")
    def introspect(payload: SessionPayload, request: Request):
        def operation():
            result = authority.introspect(payload.token)
            if result is not None and (result.get("workspace_id") != workspace_id or result.get("industry") != INDUSTRY):
                raise ValueError("Identity scope mismatch")
            return result
        return forward(request, operation)

    @app.post("/internal/auth/activation-status")
    def activation_status(payload: SessionPayload, request: Request):
        return forward(request, lambda: authority.activation_status(payload.token))

    @app.post("/internal/auth/activate-device")
    def activate_device(payload: DeviceActivationPayload, request: Request):
        return forward(request, lambda: authority.activate_device(payload.token, payload.enrollmentToken))

    @app.post("/internal/auth/operation-session")
    def operation_session(payload: OperationSessionPayload, request: Request):
        def operation():
            result = authority.operation_session(payload.token, payload.branchId)
            if not isinstance(result, dict) or result.get("workspace_id") != workspace_id or result.get("industry") != INDUSTRY:
                raise ValueError("Identity scope mismatch")
            return result
        return forward(request, operation)

    @app.post("/internal/setup/{operation}")
    def setup(operation: str, payload: dict, request: Request):
        require_service_token(request, token)
        if authority is None or not ready():
            raise HTTPException(503, "Setup authority unavailable")
        if operation not in {"status", "company", "owner", "owner-security", "owner-login", "owner-logout", "create-branch", "list-branches",
                             "roles", "device", "list-staff", "create-staff"}:
            raise HTTPException(404, "Unknown setup operation")
        try:
            return authority.setup(operation, payload, request.headers.get("x-owner-session", ""))
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            # Forward only known, non-secret authority messages. Never forward raw driver errors.
            safe_details = {
                "Developer Console rejected the enrollment token or installation authorization",
                "A valid Developer Console enrollment token is required for this installation",
                "This installation is already registered to a different organization location",
                "This installation is revoked and must be reactivated by an authorized administrator",
                "Company setup can register only a Headquarters workstation",
                "Permanent installation registration required",
                "Headquarters workstations cannot be assigned to a branch",
                "Device role is required",
            }
            try:
                detail = error.response.json().get("detail")
            except (ValueError, AttributeError):
                detail = None
            message = detail if isinstance(detail, str) and detail in safe_details else {
                401: "Owner session expired. Sign in again.",
                403: "Owner authorization rejected. Sign in as the authorized owner.",
                404: "Setup authority endpoint unavailable.",
                422: "Setup data rejected by the authority.",
                409: "Installation conflicts with an existing registration.",
            }.get(status, "Setup authority request failed.")
            raise HTTPException(status if status in (400, 401, 403, 404, 409, 422, 429) else 503,
                                message) from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Setup authority unavailable") from None

    @app.post("/internal/subscription/{operation}")
    def subscription(operation: str, payload: dict, request: Request):
        require_service_token(request, token)
        if authority is None or not ready():
            raise HTTPException(503, "Subscription authority unavailable")
        if operation not in {"plans", "history", "entitlement", "complete-setup", "quote", "evidence"}:
            raise HTTPException(404, "Unknown subscription operation")
        session = request.headers.get("x-industry-session", "")
        if not 1 <= len(session) <= 128:
            raise HTTPException(401, "Owner session required")
        try:
            return authority.subscription(operation, session, payload)
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            safe_details = {
                "Control Center licensing configuration is invalid.",
                "Developer Console did not authorize this installation for Beverage.",
                "Control Center could not provision Beverage licensing for this organization. Contact support.",
                "Control Center verification is temporarily unavailable. Try again shortly.",
                "The registered installation credential is unavailable. Contact support.",
                "The operating system credential store is unavailable. Unlock it and restart Business Suite.",
                "Could not reach Control Center. Check your internet connection and try again.",
                "The protected licensing cache is unavailable. Restart Business Suite and try again.",
                "Control Center returned an invalid Beverage entitlement. Contact support.",
                "Verified Developer Console enrollment required",
                "An active Beverage entitlement is required",
                "Complete business, owner, branch and device setup first.",
            }
            try:
                body = error.response.json()
                detail = body.get("detail")
                if not isinstance(detail, str) and isinstance(body.get("error"), dict):
                    detail = body["error"].get("message")
            except (AttributeError, ValueError):
                detail = None
            message = detail if isinstance(detail, str) and detail in safe_details else {
                401: "Sign in again to verify the subscription.",
                403: "This account or device is not authorized for Beverage licensing.",
                409: "Beverage licensing could not be completed. Contact support.",
                429: "Too many verification requests. Wait a moment and try again.",
            }.get(status, "Subscription verification is unavailable. Try again.")
            raise HTTPException(status if status in (400, 401, 403, 404, 409, 422, 429) else 503,
                                message) from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Subscription authority unavailable") from None

    @app.post("/internal/catalog/{operation}")
    def catalog(operation: str, query: CatalogRequest, request: Request):
        require_service_token(request, token)
        permission = CATALOG_PERMISSIONS.get(operation)
        if permission is None:
            raise HTTPException(404, "Unknown catalog operation")
        if authority is None or not ready() or router is None:
            raise HTTPException(503, "Catalog unavailable")
        session = request.headers.get("x-industry-session", "")
        if not 1 <= len(session) <= 128:
            raise HTTPException(401, "Beverage session required")
        try:
            scope = authority.operation_session(session, query.branchId)
            if not isinstance(scope, dict):
                raise ValueError("Invalid catalog authority response")
        except httpx.HTTPStatusError as error:
            status = error.response.status_code
            raise HTTPException(status if status in (401, 403, 429) else 503, "Catalog authorization unavailable") from None
        except (httpx.HTTPError, ValueError):
            raise HTTPException(503, "Catalog authorization unavailable") from None
        identity = HostIdentityAuthority(lambda _: scope, workspace_id, scope.get("installation_id"))
        principal = authorize(identity, session, workspace_id=workspace_id, company_id=scope.get("company_id"),
                              installation_id=scope.get("installation_id"), permission=permission, branch_id=query.branchId)
        return router.call(operation, {"companyId": principal.company_id, "branchId": query.branchId,
                                       "accountId": principal.account_id, "payload": query.payload})

    return app


def main():
    token = os.environ.pop("YENKASA_INTERNAL_TOKEN", "")
    workspace_id = os.environ.get("YENKASA_WORKSPACE_ID", "")
    directory = Path(os.environ.get("YENKASA_DATA_DIR", ""))
    if not token or not workspace_id or not directory.is_absolute() or os.environ.get("YENKASA_WORKSPACE_INDUSTRY") != INDUSTRY:
        raise RuntimeError("Suite host context required")
    authority_token = os.environ.pop("YENKASA_IDENTITY_AUTHORITY_TOKEN", "")
    authority_port = os.environ.pop("YENKASA_IDENTITY_AUTHORITY_PORT", "")
    authority = IdentityTransport(int(authority_port), authority_token)
    parent_closed = Event()

    def watch_parent():
        try:
            while sys.stdin.buffer.read(4096):
                pass
        finally:
            parent_closed.set()

    Thread(target=watch_parent, daemon=True).start()
    runtime = Runtime(directory, workspace_id, SERVICES, diagnostic_sink=authority)
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        try:
            runtime.start()
            if parent_closed.is_set():
                return
            def ready():
                monitor = runtime.monitor
                try:
                    return monitor is not None and all(
                        monitor.supervisor.discovery.resolve(name) is not None
                        for name in SERVICES
                    )
                except (KeyError, LookupError):
                    return False
            server = uvicorn.Server(uvicorn.Config(host_app(workspace_id, port, token, ready, authority, runtime.router),
                                                   log_config=None, access_log=False))
            def shutdown():
                parent_closed.wait()
                server.should_exit = True
            Thread(target=shutdown, daemon=True).start()
            print(json.dumps({"port": port}), flush=True)
            server.run(sockets=[listener])
        finally:
            runtime.close()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--worker":
        from supervisor.worker import main as worker_main
        del sys.argv[1]
        worker_main()
    else:
        main()
