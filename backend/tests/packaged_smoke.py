import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from queue import Queue
from threading import Thread
import httpx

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
