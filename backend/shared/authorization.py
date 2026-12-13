"""Fail-closed adapter contract for the existing Suite identity authority."""
from dataclasses import dataclass
from typing import Protocol
from fastapi import HTTPException


@dataclass(frozen=True)
class Principal:
    account_id: str
    company_id: str
    workspace_id: str
    installation_id: str
    branch_ids: frozenset[str]
    permissions: frozenset[str]
    active: bool
    device_activated: bool
    industry: str


class IdentityAuthority(Protocol):
    def resolve_session(self, session_token: str) -> Principal | None: ...


def authorize(authority: IdentityAuthority | None, session_token: str,
              *, workspace_id: str, company_id: str, installation_id: str,
              permission: str, branch_id: str | None = None) -> Principal:
    if not session_token.strip():
        raise HTTPException(401, "Authentication required")
    if authority is None:
        raise HTTPException(503, "Identity authority unavailable")
    try:
        actor = authority.resolve_session(session_token)
    except Exception:
        raise HTTPException(503, "Identity authority unavailable") from None
    if actor is None:
        raise HTTPException(401, "Invalid session")
    if not all((workspace_id, company_id, installation_id, permission, actor.account_id)):
        raise HTTPException(403, "Authorization context incomplete")
    if (not actor.active or not actor.device_activated
        or actor.industry != "BEVERAGE_WATER_MANUFACTURING"
        or actor.workspace_id != workspace_id
        or actor.company_id != company_id
        or actor.installation_id != installation_id
        or permission not in actor.permissions
        or (branch_id is not None and branch_id not in actor.branch_ids)):
        raise HTTPException(403, "Operation not authorized")
    return actor
