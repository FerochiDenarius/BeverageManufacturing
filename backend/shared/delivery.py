"""Durable per-subscriber delivery state, with one dispatcher per producer."""
from datetime import datetime, timezone, timedelta
import json
from sqlalchemy import String, Integer, Text, select
from sqlalchemy.orm import Mapped, mapped_column
from .events import EventBase, Outbox, enqueue


class Delivery(EventBase):
    __tablename__ = "event_delivery"
    event_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    subscriber: Mapped[str] = mapped_column(String(64), primary_key=True)
    workspace_id: Mapped[str] = mapped_column(String(128), index=True)
    status: Mapped[str] = mapped_column(String(16), default="PENDING")
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    next_attempt: Mapped[str] = mapped_column(String(40))
    failure_code: Mapped[str | None] = mapped_column(Text, nullable=True)


def stamp():
    return datetime.now(timezone.utc).isoformat()


def publish(session, workspace_id, topic, payload, subscribers):
    targets = sorted(set(subscribers))
    if not targets or any(not x or len(x) > 64 for x in targets):
        raise ValueError("Valid subscribers required")
    event_id = enqueue(session, workspace_id, topic, payload)
    for target in targets:
        session.add(Delivery(event_id=event_id, subscriber=target,
                             workspace_id=workspace_id, status="PENDING",
                             attempts=0, next_attempt=stamp()))
    return event_id


def due(session, workspace_id, limit=100):
    if not 1 <= limit <= 1000:
        raise ValueError("Invalid limit")
    return list(session.scalars(select(Delivery).where(
        Delivery.workspace_id == workspace_id, Delivery.status == "PENDING",
        Delivery.next_attempt <= stamp()).order_by(Delivery.next_attempt,
        Delivery.event_id, Delivery.subscriber).limit(limit)))


def envelope(session, delivery):
    event = session.get(Outbox, delivery.event_id)
    if event is None or event.workspace_id != delivery.workspace_id:
        raise LookupError("Event missing or workspace mismatch")
    return {"id": event.id, "workspace_id": event.workspace_id,
            "topic": event.topic, "version": event.version,
            "payload": json.loads(event.payload)}


def delivered(session, delivery):
    if delivery.status != "PENDING":
        raise ValueError("Delivery not pending")
    delivery.status = "DELIVERED"
    delivery.failure_code = None
    session.flush()
    remaining = session.scalar(select(Delivery.event_id).where(
        Delivery.event_id == delivery.event_id,
        Delivery.status != "DELIVERED").limit(1))
    if remaining is None:
        session.get(Outbox, delivery.event_id).delivered_at = stamp()


def failed(delivery, max_attempts=5):
    if delivery.status != "PENDING" or max_attempts < 1:
        raise ValueError("Invalid retry state")
    delivery.attempts += 1
    delivery.failure_code = "DELIVERY_FAILED"
    if delivery.attempts >= max_attempts:
        delivery.status = "DEAD"
    else:
        delay = min(300, 2 ** min(delivery.attempts, 8))
        delivery.next_attempt = (datetime.now(timezone.utc) + timedelta(seconds=delay)).isoformat()


def requeue(delivery):
    if delivery.status != "DEAD":
        raise ValueError("Only dead deliveries can be requeued")
    delivery.status = "PENDING"
    delivery.attempts = 0
    delivery.next_attempt = stamp()
    delivery.failure_code = None
