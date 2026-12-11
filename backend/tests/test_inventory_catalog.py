import time
from uuid import uuid4

import httpx
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from runtime import Runtime
from shared.delivery import Delivery, envelope
from shared.events import Outbox
from shared.storage import service_engine
from supervisor.manager import Supervisor


def test_catalog_and_stock_transactions_survive_worker_restart(tmp_path):
    supervisor = Supervisor(tmp_path, "catalog-workspace")
    location = {"companyId": "company-one", "branchId": "factory-one", "accountId": "actor-one"}
    try:
        supervisor.start("inventory")
        with httpx.Client(timeout=10, trust_env=False) as client:
            def call(operation, data, *, scope=location, expected=200, authorized=True):
                endpoint = supervisor.discovery.resolve("inventory")
                credential = supervisor.credentials[endpoint.generation]
                headers = {"Authorization": "Bearer " + credential} if authorized else {}
                response = client.post(endpoint.url + "/internal/inventory/" + operation, headers=headers,
                                       json={**scope, "payload": data})
                assert response.status_code == expected, response.text
                return response.json()

            product = {"name": "Oyarifa Water", "category": "Water", "size": "500 ml", "unit": "Bottle", "price": 1.19}
            call("list-products", {}, expected=401, authorized=False)
            created = call("create-product", product)
            assert created["stock"] == 0 and created["price"] == 1.19
            call("create-product", {**product, "name": "oyarifa water"}, expected=409)
            call("create-product", {**product, "price": 1.197}, expected=422)

            material = call("create-material", {"name": "Sugar", "category": "Ingredient", "unit": "kg",
                "stock": 10.125, "reorderLevel": 2, "supplier": "Test Supplier"})
            adjustment = {"itemId": material["id"], "requestId": str(uuid4()), "itemType": "material",
                          "quantity": -8.125, "reason": "Stock count"}
            bad_scope = {**location, "companyId": "company-two"}
            call("adjust-stock", adjustment, scope=bad_scope, expected=404)
            assert call("list-materials", {}, scope={**location, "branchId": "factory-two"}) == []
            corrected = call("adjust-stock", adjustment)
            assert corrected["stock"] == 2
            assert call("adjust-stock", adjustment) == corrected
            call("adjust-stock", {**adjustment, "quantity": -1}, expected=409)
            call("adjust-stock", {**adjustment, "quantity": -3, "requestId": str(uuid4())}, expected=409)
            assert [item["quantity"] for item in call("list-movements", {})] == [-8.125, 10.125]

            supervisor.stop("inventory")
            supervisor.start("inventory")
            assert call("list-products", {}) == [created]
            stored = call("list-materials", {})[0]
            assert stored["id"] == material["id"] and stored["stock"] == 2 and stored["status"] == "Low Stock"
            assert call("adjust-stock", adjustment) == corrected
    finally:
        supervisor.close()

    engine = service_engine("inventory", tmp_path / "services" / "inventory")
    try:
        with Session(engine) as session:
            outbox = session.scalars(select(Outbox)).all()
            assert all(event.workspace_id == "catalog-workspace" for event in outbox)
            assert sorted(event.topic for event in outbox) == [
                "inventory.catalog-created", "inventory.catalog-created",
                "inventory.stock-movement", "inventory.stock-movement",
            ]
    finally:
        engine.dispose()


def test_inventory_events_wait_for_sync_and_are_committed_once(tmp_path):
    workspace = "catalog-sync-fixture"
    runtime = Runtime(tmp_path, workspace, ["inventory", "synchronization"], interval=0.1)
    runtime.start()
    producer = service_engine("inventory", tmp_path / "services/inventory")
    consumer = service_engine("synchronization", tmp_path / "services/synchronization")
    try:
        monitor = runtime.monitor
        supervisor = monitor.supervisor
        with monitor.lock:
            supervisor.stop("synchronization")
        created = runtime.router.call("create-material", {"companyId": "company", "branchId": "factory", "accountId": "operator",
            "payload": {"name": "Sugar", "category": "Ingredient", "unit": "kg", "supplier": "Fixture Supplier",
                        "stock": 20, "reorderLevel": 5}})
        assert created["stock"] == 20
        with Session(producer) as session:
            assert len(session.scalars(select(Delivery).where(Delivery.status == "PENDING")).all()) == 2
        monitor.start_service("synchronization")
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            with Session(producer) as session:
                delivered = session.scalars(select(Delivery).where(Delivery.status == "DELIVERED")).all()
                if len(delivered) == 2:
                    replay = envelope(session, delivered[0])
                    break
            time.sleep(0.2)
        else:
            raise AssertionError("The synchronization worker did not receive both inventory events")
        endpoint = supervisor.discovery.resolve("synchronization")
        headers = {"Authorization": "Bearer " + supervisor.credentials[endpoint.generation]}
        with httpx.Client(timeout=5, trust_env=False) as client:
            response = client.post(endpoint.url + "/internal/events", headers=headers, json=replay)
            assert response.status_code == 200 and response.json()["committed"] is True
        with consumer.connect() as connection:
            rows = connection.execute(text("SELECT topic, company_id, branch_id FROM catalog_sync_journal ORDER BY topic")).all()
            assert rows == [("inventory.catalog-created", "company", "factory"),
                            ("inventory.stock-movement", "company", "factory")]
            assert connection.execute(text("SELECT COUNT(*) FROM event_inbox")).scalar_one() == 2
    finally:
        runtime.close()
        producer.dispose()
        consumer.dispose()
