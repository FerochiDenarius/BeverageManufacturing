from sqlalchemy.orm import Session
from supervisor.manager import Supervisor
from shared.event_transport import EventTransport
from shared.storage import service_engine
from shared.events import Inbox
from uuid import uuid4


def test_network_delivery(tmp_path):
    supervisor = Supervisor(tmp_path, "w")
    try:
        supervisor.start("inventory")
        transport = EventTransport(supervisor.discovery, supervisor.credentials)
        event = {"id": str(uuid4()), "workspace_id": "w", "topic": "infrastructure.probe", "version": 1, "payload": {}}
        assert transport("inventory", event)
        assert transport("inventory", event)
        assert not transport("inventory", dict(event, workspace_id="other"))
        assert not transport("inventory", dict(event, topic="batch.completed"))
        assert not transport("missing", event)
        engine = service_engine("inventory", tmp_path / "services/inventory")
        try:
            with Session(engine) as session:
                assert session.query(Inbox).count() == 1
        finally:
            engine.dispose()
    finally:
        supervisor.close()
