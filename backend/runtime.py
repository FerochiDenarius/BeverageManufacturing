"""Development host lifecycle; no independent identity enrollment."""
from pathlib import Path
from supervisor.manager import Supervisor
from supervisor.monitor import Monitor
from gateway.main import attach_supervisor
from shared.backup import snapshot
from shared.diagnostic_queue import DiagnosticQueue
from shared.diagnostics import report


class Runtime:
    def __init__(self, workspace, workspace_id, services, interval=2):
        self.workspace = Path(workspace).resolve()
        self.workspace_id = workspace_id
        self.services = tuple(services)
        if not self.services or len(set(self.services)) != len(self.services):
            raise ValueError("Unique services required")
        self.interval = interval
        self.diagnostics = DiagnosticQueue(self.workspace / "diagnostics.db")
        self.monitor = None
        self.router = None

    def start(self):
        if self.monitor is not None:
            raise RuntimeError("Runtime already started")
        supervisor = Supervisor(self.workspace, self.workspace_id)
        monitor = Monitor(supervisor, self.interval)
        try:
            for name in self.services:
                monitor.start_service(name)
            self.router = attach_supervisor(supervisor)
            monitor.start()
            self.monitor = monitor
        except BaseException:
            monitor.close()
            self.router = None
            report(self.diagnostics, "supervisor", "START_FAILED")
            raise

    def close(self):
        if self.monitor is not None:
            self.monitor.close()
            self.monitor = None
            self.router = None

    def backup(self, destination):
        """Development runtime owns its workers; external writers must be absent."""
        running = self.monitor is not None
        self.close()
        try:
            snapshot(self.workspace, destination, self.workspace_id)
        finally:
            if running:
                self.start()
