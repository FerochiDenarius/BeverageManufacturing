import pytest
from sqlalchemy.orm import Session
from shared.storage import service_engine
from shared.events import EventBase, enqueue, pending, acknowledge, consume


def test_service_isolation(tmp_path):
    a = service_engine("production", tmp_path / "production")
    b = service_engine("inventory", tmp_path / "inventory")
    try:
        for engine in (a, b):
            EventBase.metadata.create_all(engine)
        with Session(a) as s, s.begin():
            enqueue(s, "workspace", "batch.completed", {"quantity": 10})
        with Session(b) as s:
            assert pending(s, "workspace") == []
    finally:
        a.dispose()
        b.dispose()


def test_transactional_delivery(tmp_path):
    engine = service_engine("inventory", tmp_path / "inventory")
    EventBase.metadata.create_all(engine)
    envelope = {"id": "event-1", "workspace_id": "w", "topic": "batch.completed", "version": 1}
    calls = []
    try:
        with pytest.raises(RuntimeError):
            with Session(engine) as s, s.begin():
                consume(s, "w", envelope, lambda *_: (_ for _ in ()).throw(RuntimeError()))
        with Session(engine) as s, s.begin():
            assert consume(s, "w", envelope, lambda *_: calls.append(1))
        with Session(engine) as s, s.begin():
            assert not consume(s, "w", envelope, lambda *_: calls.append(2))
        assert calls == [1]
        with Session(engine) as s, s.begin():
            event_id = enqueue(s, "w", "stock.updated", {})
        with Session(engine) as s, s.begin():
            assert pending(s, "w")[0].id == event_id
            acknowledge(s, "w", event_id)
        with Session(engine) as s:
            assert pending(s, "w") == []
    finally:
        engine.dispose()
