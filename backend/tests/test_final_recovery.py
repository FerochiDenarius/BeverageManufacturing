from uuid import uuid4
import httpx
from sqlalchemy.orm import Session
from supervisor.manager import Supervisor
from shared.storage import service_engine
from shared.migrate import upgrade
from shared.delivery import publish, Delivery, failed, requeue
from shared.dispatcher import dispatch_tick
from shared.event_transport import EventTransport
from shared.events import Inbox


def test_lost_ack_and_dead_recovery(tmp_path):
    supervisor = Supervisor(tmp_path, "w")
    path = tmp_path / "services/production"
    upgrade("production", path)
    engine = service_engine("production", path)
    try:
        supervisor.start("inventory")
        transport = EventTransport(supervisor.discovery, supervisor.credentials)
        with Session(engine) as s, s.begin():
            identifier = publish(s, "w", "infrastructure.probe", {}, ["inventory"])
        def lost_ack(subscriber, event):
            assert transport(subscriber, event)
            return False
        assert dispatch_tick(engine, "w", lost_ack)["failed"] == 1
        with Session(engine) as s, s.begin():
            item = s.get(Delivery, (identifier, "inventory"))
            for _ in range(4):
                failed(item)
            assert item.status == "DEAD"
            requeue(item)
        assert dispatch_tick(engine, "w", transport)["delivered"] == 1
        consumer = service_engine("inventory", tmp_path / "services/inventory")
        try:
            with Session(consumer) as s:
                assert s.query(Inbox).count() == 1
        finally:
            consumer.dispose()
    finally:
        engine.dispose()
        supervisor.close()


def test_unauthorized_event_does_not_commit(tmp_path):
    supervisor = Supervisor(tmp_path, "w")
    try:
        supervisor.start("inventory")
        endpoint = supervisor.discovery.resolve("inventory")
        event = {"id": str(uuid4()), "workspace_id": "w", "topic": "infrastructure.probe", "version": 1, "payload": {}}
        with httpx.Client(trust_env=False, timeout=3) as client:
            for headers in ({}, {"Authorization": "Bearer invalid"}):
                response = client.post(endpoint.url + "/internal/events", json=event, headers=headers)
                assert response.status_code in (401, 403)
        engine = service_engine("inventory", tmp_path / "services/inventory")
        try:
            with Session(engine) as s:
                assert s.query(Inbox).count() == 0
        finally:
            engine.dispose()
    finally:
        supervisor.close()
