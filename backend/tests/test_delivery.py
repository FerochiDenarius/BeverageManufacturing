from sqlalchemy.orm import Session
from shared.storage import service_engine
from shared.events import EventBase, Outbox
from shared.delivery import publish, due, delivered, failed, requeue, Delivery


def test_independent_delivery_and_recovery(tmp_path):
    engine = service_engine("production", tmp_path / "production")
    EventBase.metadata.create_all(engine)
    try:
        with Session(engine) as s, s.begin():
            event_id = publish(s, "w", "batch.completed", {}, ["inventory", "finance"])
        with Session(engine) as s, s.begin():
            assert len(due(s, "w")) == 2
            assert not due(s, "other")
            delivered(s, s.get(Delivery, (event_id, "inventory")))
            failed(s.get(Delivery, (event_id, "finance")), max_attempts=1)
            assert s.get(Outbox, event_id).delivered_at is None
        with Session(engine) as s, s.begin():
            item = s.get(Delivery, (event_id, "finance"))
            assert item.status == "DEAD"
            requeue(item)
            assert len(due(s, "w")) == 1
            delivered(s, item)
        with Session(engine) as s:
            assert s.get(Outbox, event_id).delivered_at is not None
            assert not due(s, "w")
    finally:
        engine.dispose()
