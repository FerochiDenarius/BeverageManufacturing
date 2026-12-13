"""Consume identity from the Suite-owned authority; never create local sessions."""
from .authorization import Principal

class HostIdentityAuthority:
    def __init__(self, introspect, workspace_id, installation_id):
        self.introspect = introspect
        self.workspace_id = workspace_id
        self.installation_id = installation_id

    def resolve_session(self, token):
        if not isinstance(token, str) or not token.strip():
            return None
        record = self.introspect(token)
        if record is None:
            return None
        if not isinstance(record, dict):
            raise ValueError("Invalid authority response")
        def identity(key):
            value = record[key]
            if not isinstance(value, str) or not value.strip():
                raise ValueError("Invalid authority identity")
            return value
        def strings(key):
            values = record[key]
            if not isinstance(values, list) or any(not isinstance(v, str) or not v.strip() for v in values):
                raise ValueError("Invalid authority scope")
            return frozenset(values)
        if type(record["active"]) is not bool or type(record["device_activated"]) is not bool:
            raise ValueError("Invalid authority status")
        if identity("workspace_id") != self.workspace_id or identity("installation_id") != self.installation_id:
            return None
        return Principal(account_id=identity("account_id"), company_id=identity("company_id"),
                         workspace_id=self.workspace_id, installation_id=self.installation_id,
                         branch_ids=strings("branch_ids"), permissions=strings("permissions"),
                         active=record["active"], device_activated=record["device_activated"],
                         industry=identity("industry"))
