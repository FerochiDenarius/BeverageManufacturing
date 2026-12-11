"""Accept committed catalog events in the synchronization worker's own database."""
from datetime import datetime, timezone
import json
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import text


CATALOG_EVENT_TOPICS = frozenset({"inventory.catalog-created", "inventory.stock-movement"})


class EventScope(BaseModel):
    model_config = ConfigDict(strict=True)
    companyId: str = Field(min_length=1, max_length=36)
    branchId: str = Field(min_length=1, max_length=36)


def record_catalog_event(session, event):
    payload = event["payload"]
    scope = EventScope.model_validate(payload)
    fields = ("id",) if event["topic"] == "inventory.catalog-created" else ("itemId", "movementId")
    for field in fields:
        if not isinstance(payload[field], str):
            raise ValueError("Invalid inventory event identifier")
        UUID(payload[field])
    if event["topic"] == "inventory.stock-movement":
        if type(payload["quantityMilli"]) is not int or not payload["quantityMilli"]:
            raise ValueError("Invalid movement quantity")
        if type(payload["balanceMilli"]) is not int or payload["balanceMilli"] < 0:
            raise ValueError("Invalid movement balance")
    encoded = json.dumps(payload, separators=(",", ":"), allow_nan=False)
    if len(encoded.encode()) > 16_384:
        raise ValueError("Catalog event is too large")
    session.execute(text("""INSERT INTO catalog_sync_journal (workspace_id, event_id, topic, company_id,
        branch_id, payload, received_at) VALUES (:workspace, :id, :topic, :company, :branch, :payload, :received)"""),
        {"workspace": event["workspace_id"], "id": event["id"], "topic": event["topic"], "company": scope.companyId,
         "branch": scope.branchId, "payload": encoded, "received": datetime.now(timezone.utc).isoformat()})
