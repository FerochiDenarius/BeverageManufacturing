"""Development host lifecycle; no independent identity enrollment."""
from pathlib import Path
from threading import Event, Thread
from shared.storage import service_engine
from shared.dispatcher import dispatch_tick
from shared.event_transport import EventTransport
from supervisor.manager import Supervisor
from supervisor.monitor import Monitor
from gateway.main import attach_supervisor
from shared.backup import snapshot
from shared.diagnostic_queue import DiagnosticQueue
from shared.diagnostics import report


class Runtime:
    def __init__(self, workspace, workspace_id, services, interval=2, diagnostic_sink=None):
        self.workspace = Path(workspace).resolve()
        self.workspace_id = workspace_id
        self.services = tuple(services)
        if not self.services or len(set(self.services)) != len(self.services):
            raise ValueError("Unique services required")
        if interval <= 0:
            raise ValueError('Positive interval required')
        self.interval = interval
        self.diagnostics = DiagnosticQueue(self.workspace / "diagnostics.db")
        self.monitor = None
        self.router = None
        self.diagnostic_sink = diagnostic_sink
        self.dispatch_stop = Event()
        self.dispatch_thread = None

    def _dispatch(self, supervisor):
        transport = EventTransport(supervisor.discovery, supervisor.credentials)
        while not self.dispatch_stop.wait(self.interval):
            for name in self.services:
                if self.dispatch_stop.is_set():
                    return
                engine = None
                try:
                    engine = service_engine(name, self.workspace / "services" / name)
                    dispatch_tick(engine, self.workspace_id, transport, limit=10)
                except Exception:
                    report(self.diagnostics, "supervisor", "EVENT_DELIVERY_FAILED")
                finally:
                    if engine is not None:
                        engine.dispose()
            try:
                self.diagnostics.flush(self.diagnostic_sink)
            except Exception:
                # Spool may be temporarily unavailable; retry next cycle.
                pass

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
            self.dispatch_stop.clear()
            self.dispatch_thread = Thread(target=self._dispatch, args=(supervisor,), daemon=True)
            self.dispatch_thread.start()
        except BaseException:
            monitor.close()
            self.router = None
            report(self.diagnostics, "supervisor", "START_FAILED")
            raise

    def close(self):
        self.dispatch_stop.set()
        if self.dispatch_thread is not None:
            self.dispatch_thread.join(timeout=60)
            if self.dispatch_thread.is_alive():
                raise RuntimeError('Dispatcher did not stop; backup refused')
            self.dispatch_thread = None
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
