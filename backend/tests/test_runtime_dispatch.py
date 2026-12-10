import time
from sqlalchemy.orm import Session
from runtime import Runtime
from shared.storage import service_engine
from shared.delivery import publish, Delivery
from shared.events import Inbox


def test_automatic_dispatch(tmp_path):
    runtime = Runtime(tmp_path, "w", ["production", "inventory"], interval=0.1)
    runtime.start()
    producer = service_engine("production", tmp_path / "services/production")
    consumer = service_engine("inventory", tmp_path / "services/inventory")
    try:
        with Session(producer) as s, s.begin():
            identifier = publish(s, "w", "infrastructure.probe", {}, ["inventory"])
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            with Session(producer) as s:
                if s.get(Delivery, (identifier, "inventory")).status == "DELIVERED":
                    break
            time.sleep(0.1)
        else:
            raise AssertionError("Automatic delivery timed out")
        with Session(consumer) as s:
            assert s.get(Inbox, ("w", identifier)) is not None
    finally:
        runtime.close()
        producer.dispose()
        consumer.dispose()
    assert runtime.dispatch_thread is None
