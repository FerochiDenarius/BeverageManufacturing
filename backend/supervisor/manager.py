"""Development process supervisor. Electron integration is deliberately deferred."""
from dataclasses import dataclass
import json
import os
from pathlib import Path
from queue import Queue, Empty
import re
import subprocess
import sys
from threading import Thread
import time
from uuid import uuid4
import httpx
from .discovery import Discovery, Endpoint
from shared.service_security import new_service_token


@dataclass
class Child:
    process: subprocess.Popen
    endpoint: Endpoint


class Supervisor:
    """Single-controller lifecycle; call start, poll and stop serially."""

    def __init__(self, workspace: Path, workspace_id: str, timeout: float = 15):
        if not workspace_id.strip() or timeout <= 0:
            raise ValueError("Workspace identity and positive timeout required")
        self.workspace = workspace.resolve()
        self.workspace_id = workspace_id
        self.timeout = timeout
        self.discovery = Discovery()
        self.credentials: dict[str, str] = {}
        self.children: dict[str, Child] = {}
        self.managed: set[str] = set()
        self.closed = False
        self.restarts: dict[str, int] = {}

    def start(self, name: str) -> Endpoint:
        if self.closed or name in self.children:
            raise RuntimeError("Supervisor closed or service already managed")
        if not re.fullmatch(r"[a-z][a-z0-9-]{0,63}", name):
            raise ValueError("Invalid service name")
        generation = uuid4().hex
        token = new_service_token()
        data = self.workspace / "services" / name
        data.mkdir(parents=True, exist_ok=True)
        # Allowlist runtime variables; do not inherit another workspace's credentials.
        keys = {"PATH", "SYSTEMROOT", "WINDIR", "TEMP", "TMP", "HOME", "USERPROFILE", "LANG", "LC_ALL"}
        env = {k: v for k, v in os.environ.items() if k.upper() in keys}
        env.update(YENKASA_WORKSPACE_ID=self.workspace_id,
                   YENKASA_WORKSPACE_INDUSTRY="BEVERAGE_WATER_MANUFACTURING",
                   YENKASA_DATA_DIR=str(data), PYTHONUNBUFFERED="1",
                   YENKASA_INTERNAL_TOKEN=token)
        command = ([sys.executable, "--worker"] if getattr(sys, "frozen", False) else
                   [sys.executable, "-m", "supervisor.worker"])
        if getattr(sys, "frozen", False):
            env["PYINSTALLER_RESET_ENVIRONMENT"] = "1"
        process = subprocess.Popen(
            command + ["--name", name, "--generation", generation],
            cwd=Path(__file__).resolve().parents[1], env=env,
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            text=True,
        )
        messages = Queue()
        def read():
            try:
                messages.put(process.stdout.readline())
            except Exception:
                messages.put("")
        Thread(target=read, daemon=True).start()
        deadline = time.monotonic() + self.timeout
        try:
            try:
                line = messages.get(timeout=self.timeout)
            except Empty:
                raise TimeoutError("Service did not announce its port") from None
            port = json.loads(line)["port"]
            if type(port) is not int or not 1 <= port <= 65535:
                raise ValueError("Invalid worker port")
            endpoint = Endpoint(name, port, generation)
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError("Service exited during startup")
                if self._healthy(endpoint, token):
                    self.children[name] = Child(process, endpoint)
                    self.credentials[generation] = token
                    self.discovery.publish(endpoint)
                    if name not in self.managed:
                        self.restarts.pop(name, None)
                    self.managed.add(name)
                    return endpoint
                time.sleep(0.1)
            raise TimeoutError("Service health check timed out")
        except BaseException:
            self._terminate(process)
            raise

    @staticmethod
    def _healthy(endpoint: Endpoint, token: str) -> bool:
        try:
            with httpx.Client(timeout=0.5, trust_env=False) as client:
                response = client.get(endpoint.url + "/health", headers={"Authorization": "Bearer " + token})
                return response.status_code == 200 and response.json() == {
                    "status": "ok", "service": endpoint.name, "generation": endpoint.generation}
        except (httpx.HTTPError, ValueError):
            return False

    @staticmethod
    def _terminate(process: subprocess.Popen) -> None:
        if process.poll() is None:
            if process.stdin:
                process.stdin.close()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=5)
        if process.stdin and not process.stdin.closed:
            process.stdin.close()
        if process.stdout:
            process.stdout.close()

    def _stop_child(self, name: str) -> None:
        child = self.children[name]
        self.discovery.withdraw(name, child.endpoint.generation)
        self.credentials.pop(child.endpoint.generation, None)
        self._terminate(child.process)
        del self.children[name]

    def stop(self, name: str) -> None:
        if name in self.children:
            self._stop_child(name)
        self.managed.discard(name)

    def poll(self) -> dict[str, str]:
        """One monitoring tick; bounded recovery, no infinite restart loop."""
        result = {}
        for name in sorted(self.managed):
            child = self.children.get(name)
            if child is not None and child.process.poll() is None and self._healthy(child.endpoint, self.credentials.get(child.endpoint.generation, '')):
                result[name] = "healthy"
                continue
            if child is not None:
                self._stop_child(name)
            count = self.restarts.get(name, 0)
            if count >= 3:
                self.managed.remove(name)
                result[name] = "failed"
                continue
            self.restarts[name] = count + 1
            try:
                self.start(name)
                result[name] = "restarted"
            except Exception:
                result[name] = "retry-pending" if self.restarts[name] < 3 else "failed"
        return result

    def close(self) -> None:
        self.closed = True
        for name in reversed(list(self.children)):
            self.stop(name)
        self.managed.clear()
