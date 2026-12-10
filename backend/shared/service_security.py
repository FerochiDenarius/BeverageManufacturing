"""Ephemeral internal credentials; distinct from user authentication."""
import secrets
from fastapi import HTTPException, Request


def new_service_token() -> str:
    return secrets.token_urlsafe(32)


def require_service_token(request: Request, expected: str) -> None:
    supplied = request.headers.get("authorization", "")
    if not expected or not secrets.compare_digest(
        supplied.encode("utf-8"), ("Bearer " + expected).encode("utf-8")
    ):
        raise HTTPException(401, "Internal authentication required")
