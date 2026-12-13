from sqlalchemy.orm import Session
from shared.storage import service_engine
from shared.migrate import upgrade
from shared.delivery import publish, Delivery
from shared.dispatcher import dispatch_tick


def test_dispatch_independent_acknowledgments(tmp_path):
    path = tmp_path / "production"
    upgrade("production", path)
    engine = service_engine("production", path)
    try:
        with Session(engine) as s, s.begin():
            identifier = publish(s, "w", "batch.completed", {}, ["inventory", "finance"])
        assert dispatch_tick(engine, "other", lambda *_: True) == {"delivered": 0, "failed": 0}
        assert dispatch_tick(engine, "w", lambda subscriber, event: subscriber == "inventory") == {"delivered": 1, "failed": 1}
        with Session(engine) as s:
            assert s.get(Delivery, (identifier, "inventory")).status == "DELIVERED"
            assert s.get(Delivery, (identifier, "finance")).attempts == 1
        assert dispatch_tick(engine, "w", lambda *_: True) == {"delivered": 0, "failed": 0}
    finally:
        engine.dispose()
