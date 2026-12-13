"""Single-controller dispatcher. Transport must acknowledge committed consumer work."""
from sqlalchemy.orm import Session
from .delivery import due, envelope, delivered, failed, Delivery


def dispatch_tick(engine, workspace_id, transport, limit=100):
    with Session(engine) as session:
        keys = [(item.event_id, item.subscriber) for item in due(session, workspace_id, limit)]
    result = {"delivered": 0, "failed": 0}
    for key in keys:
        with Session(engine) as session, session.begin():
            item = session.get(Delivery, key)
            if item is None or item.workspace_id != workspace_id or item.status != "PENDING":
                continue
            event = envelope(session, item)
            try:
                acknowledged = transport(item.subscriber, event) is True
            except Exception:
                acknowledged = False
            if acknowledged:
                delivered(session, item)
                result["delivered"] += 1
            else:
                failed(item)
                result["failed"] += 1
    return result
