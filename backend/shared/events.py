"""Transactional outbox/inbox primitives. Transport is deliberately separate."""
from datetime import datetime, timezone
import json
from uuid import uuid4
from sqlalchemy import String, Text, Integer, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session
from sqlalchemy.dialects.sqlite import insert


class EventBase(DeclarativeBase):
    pass


class Outbox(EventBase):
    __tablename__ = "event_outbox"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    workspace_id: Mapped[str] = mapped_column(String(128))
    topic: Mapped[str] = mapped_column(String(128))
    version: Mapped[int] = mapped_column(Integer)
    payload: Mapped[str] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(String(40))
    delivered_at: Mapped[str | None] = mapped_column(String(40), nullable=True, index=True)


class Inbox(EventBase):
    __tablename__ = "event_inbox"
    workspace_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    received_at: Mapped[str] = mapped_column(String(40))


def now():
    return datetime.now(timezone.utc).isoformat()


def enqueue(session: Session, workspace_id: str, topic: str, payload: dict, version: int = 1) -> str:
    if not workspace_id or not topic or version < 1:
        raise ValueError("Invalid event envelope")
    event_id = str(uuid4())
    session.add(Outbox(id=event_id, workspace_id=workspace_id, topic=topic,
                       version=version, payload=json.dumps(payload, allow_nan=False),
                       created_at=now(), delivered_at=None))
    return event_id


def pending(session: Session, workspace_id: str, limit: int = 100):
    if not 1 <= limit <= 1000:
        raise ValueError("Invalid batch size")
    return list(session.scalars(select(Outbox).where(
        Outbox.workspace_id == workspace_id, Outbox.delivered_at.is_(None)
    ).order_by(Outbox.created_at, Outbox.id).limit(limit)))


def acknowledge(session: Session, workspace_id: str, event_id: str):
    row = session.get(Outbox, event_id)
    if row is None or row.workspace_id != workspace_id:
        raise LookupError("Unknown event")
    if row.delivered_at is None:
        row.delivered_at = now()


def consume(session: Session, workspace_id: str, envelope: dict, handler) -> bool:
    """Handler and inbox marker share caller's transaction; caller must roll back on error."""
    if not workspace_id or envelope["workspace_id"] != workspace_id:
        raise ValueError("Event workspace mismatch")
    if not envelope["id"] or not envelope["topic"] or envelope["version"] != 1:
        raise ValueError("Unsupported event envelope")
    result = session.execute(insert(Inbox).values(
        workspace_id=workspace_id, event_id=envelope["id"], received_at=now()
    ).on_conflict_do_nothing(index_elements=["workspace_id", "event_id"]))
    if result.rowcount == 0:
        return False
    handler(session, envelope)
    return True
