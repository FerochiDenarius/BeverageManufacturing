import json
import os
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import time
from queue import Queue
from threading import Thread
from uuid import uuid4
import httpx


def verify_packaged_delivery(workspace):
    service_dir = workspace / "services"
    event_id = str(uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()
    with closing(sqlite3.connect(service_dir / "production" / "service.db")) as producer:
        # Seed an outbox transaction so the executable's real dispatcher and
        # inventory worker run without adding a test-only production endpoint.
        with producer:
            producer.execute(
                "INSERT INTO event_outbox (id, workspace_id, topic, version, payload, created_at) "
                "VALUES (?, 'smoke', 'infrastructure.probe', 1, '{}', ?)", (event_id, timestamp),
            )
            producer.execute(
                "INSERT INTO event_delivery (event_id, subscriber, workspace_id, status, attempts, next_attempt) "
                "VALUES (?, 'inventory', 'smoke', 'PENDING', 0, ?)", (event_id, timestamp),
            )
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            status = producer.execute(
                "SELECT status FROM event_delivery WHERE event_id = ?", (event_id,),
            ).fetchone()[0]
            if status == "DELIVERED":
                break
            time.sleep(0.2)
        else:
            raise AssertionError(f"Packaged production event did not reach inventory ({status})")
    with closing(sqlite3.connect(service_dir / "inventory" / "service.db")) as consumer:
        count = consumer.execute(
            "SELECT count(*) FROM event_inbox WHERE workspace_id = 'smoke' AND event_id = ?", (event_id,),
        ).fetchone()[0]
        assert count == 1


def main():
    executable = Path(sys.argv[1]).resolve(strict=True)
    token = "a" * 64
    with tempfile.TemporaryDirectory() as directory:
        env = dict(os.environ, YENKASA_WORKSPACE_ID="smoke", YENKASA_WORKSPACE_INDUSTRY="BEVERAGE_WATER_MANUFACTURING",
                   YENKASA_DATA_DIR=directory, YENKASA_INTERNAL_TOKEN=token,
                   YENKASA_IDENTITY_AUTHORITY_TOKEN="b"*64, YENKASA_IDENTITY_AUTHORITY_PORT="8765")
        process = subprocess.Popen([str(executable)], cwd=directory, env=env, stdin=subprocess.PIPE,
                                   stdout=subprocess.PIPE, text=True)
        messages = Queue()
        Thread(target=lambda: messages.put(process.stdout.readline()), daemon=True).start()
        try:
            port = json.loads(messages.get(timeout=240))["port"]
            url = f"http://127.0.0.1:{port}/health"
            with httpx.Client(trust_env=False, timeout=2) as client:
                for _ in range(100):
                    try:
                        response = client.get(url, headers={"Authorization": "Bearer "+token})
                        if response.status_code == 200:
                            break
                    except httpx.HTTPError:
                        pass
                    time.sleep(.2)
                else:
                    raise RuntimeError("Packaged runtime not ready")
                assert response.json() == {"port": port, "workspaceId": "smoke", "industryId": "BEVERAGE_WATER_MANUFACTURING"}
                assert client.get(url).status_code in (401,403)
                # Exercise the actual packaged gateway's authentication boundary.
                auth_url = f"http://127.0.0.1:{port}/internal/auth/introspect"
                assert client.post(auth_url, json={"token": "smoke"}).status_code in (401, 403)
                assert client.post(auth_url, json={"token": ""}, headers={"Authorization": "Bearer "+token}).status_code == 422

            assert len(list(Path(directory).glob("services/*/service.db"))) == 9
            verify_packaged_delivery(Path(directory))
            print("Packaged production outbox delivered to the inventory worker inbox")
        finally:
            process.stdin.close()
            try:
                process.wait(timeout=120)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
                raise
            process.stdout.close()
        assert process.returncode == 0

if __name__ == "__main__":
    main()
