"""Trusted host configuration only; never accept authority URLs from renderer input."""
import httpx

class IdentityTransport:
    def __init__(self, port, credential, transport=None):
        if type(port) is not int or not 1 <= port <= 65535:
            raise ValueError("Invalid authority port")
        if not isinstance(credential, str) or len(credential) < 32 or not credential.isascii() or not credential.isalnum():
            raise ValueError("Invalid authority credential")
        self._base = f"http://127.0.0.1:{port}/internal/industry/identity/"
        self._credential = credential
        self._transport = transport

    def _post(self, operation, payload):
        with httpx.Client(timeout=5, trust_env=False, follow_redirects=False,
                          transport=self._transport) as client:
            response = client.post(self._base + operation, json=payload,
                                   headers={"Authorization": "Bearer " + self._credential})
            response.raise_for_status()
            return response.json()

    def introspect(self, token):
        result = self._post("introspect", {"token": token})
        if result is not None and not isinstance(result, dict):
            raise ValueError("Invalid authority response")
        return result

    def operation_session(self, token, branch_id):
        return self._post("operation-session", {"token": token, "branchId": branch_id})

    def login(self, username, password, branch_id=""):
        result = self._post("login", {"username": username, "password": password, "branchId": branch_id})
        if not isinstance(result, dict) or not isinstance(result.get("token"), str) or not result["token"]:
            raise ValueError("Invalid login response")
        return result

    def activation_status(self, token):
        result = self._post("activation-status", {"token": token})
        if not isinstance(result, dict) or result.get("deviceScope") not in {"BRANCH", "HEADQUARTERS"}:
            raise ValueError("Invalid device activation status")
        return result

    def activate_device(self, token, enrollment_token):
        result = self._post("activate-device", {"token": token, "enrollmentToken": enrollment_token})
        if not isinstance(result, dict) or type(result.get("dashboardAllowed")) is not bool:
            raise ValueError("Invalid device activation response")
        return result

    def owner_login(self, username, password):
        result = self._post("owner-login", {"username": username, "password": password})
        if not isinstance(result, dict) or not isinstance(result.get("token"), str) or not result["token"]:
            raise ValueError("Invalid owner login response")
        return result

    def logout(self, token):
        if self._post("logout", {"token": token}) != {"ok": True}:
            raise ValueError("Invalid logout response")

    def setup(self, operation, payload=None, owner_session=""):
        routes = {"status": ("GET", "status"), "company": ("PUT", "company"),
                  "owner": ("PUT", "owner"), "owner-security": ("PUT", "owner-security"),
                  "owner-login": ("POST", "owner-login"), "owner-logout": ("POST", "owner-logout"), "create-branch": ("POST", "branches"),
                  "list-branches": ("GET", "branches"), "roles": ("GET", "roles"), "device": ("POST", "devices"),
                  "list-staff": ("GET", "staff"), "create-staff": ("POST", "staff")}
        if operation not in routes:
            raise ValueError("Unknown setup operation")
        method, path = routes[operation]
        headers = {"Authorization": "Bearer " + self._credential, "X-Owner-Session": owner_session}
        with httpx.Client(timeout=30, trust_env=False, follow_redirects=False, transport=self._transport) as client:
            response = client.request(method, self._base.replace("/identity/", "/setup/") + path,
                                      headers=headers, **({"json": payload} if method != "GET" else {}))
            response.raise_for_status()
            return response.json()

    def subscription(self, operation, session, payload=None):
        routes = {"plans": "GET", "history": "GET", "entitlement": "GET", "complete-setup": "POST", "quote": "POST", "evidence": "POST"}
        if operation not in routes or not isinstance(session, str) or not 1 <= len(session) <= 128:
            raise ValueError("Invalid subscription request")
        method = routes[operation]
        with httpx.Client(timeout=30, trust_env=False, follow_redirects=False, transport=self._transport) as client:
            headers = {"Authorization": "Bearer " + self._credential, "X-Industry-Session": session}
            if isinstance(payload, dict) and isinstance(payload.get("branchId"), str) and payload["branchId"]:
                headers["X-Branch-ID"] = payload["branchId"]
            response = client.request(method, self._base.removesuffix("identity/") + "subscription/" + operation,
                headers=headers,
                **({"json": payload} if method == "POST" else {}))
            response.raise_for_status()
            return response.json()

    def enqueue(self, event):
        from .diagnostics import SERVICES, CODES
        if event.service not in SERVICES or event.code not in CODES:
            raise ValueError("Unsupported diagnostic")
        with httpx.Client(timeout=5, trust_env=False, follow_redirects=False, transport=self._transport) as client:
            response = client.post(self._base.removesuffix("identity/") + "diagnostics",
                json={"event_id": event.event_id, "service": event.service, "code": event.code},
                headers={"Authorization": "Bearer " + self._credential})
            response.raise_for_status()
            if response.json() != {"event_id": event.event_id, "queued": True}:
                raise ValueError("Diagnostic acknowledgment mismatch")
