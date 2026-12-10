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

    def login(self, username, password, branch_id):
        result = self._post("login", {"username": username, "password": password, "branchId": branch_id})
        if not isinstance(result, dict) or not isinstance(result.get("token"), str) or not result["token"]:
            raise ValueError("Invalid login response")
        return result

    def owner_login(self, username, password):
        result = self._post("owner-login", {"username": username, "password": password})
        if not isinstance(result, dict) or not isinstance(result.get("token"), str) or not result["token"]:
            raise ValueError("Invalid owner login response")
        return result

    def logout(self, token):
        if self._post("logout", {"token": token}) != {"ok": True}:
            raise ValueError("Invalid logout response")
