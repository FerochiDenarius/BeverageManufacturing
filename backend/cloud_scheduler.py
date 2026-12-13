"""Host-owned background scheduler. Never accepts renderer credentials."""
from threading import Event, Thread, Lock

class CloudScheduler:
    def __init__(self, run_batch, interval=30, max_delay=300):
        if not 0 < interval <= max_delay:
            raise ValueError("Invalid synchronization interval")
        self.run_batch = run_batch
        self.interval = interval
        self.max_delay = max_delay
        self.stop_event = Event()
        self.lock = Lock()
        self.thread = None
        self.status = "idle"

    def start(self):
        with self.lock:
            if self.thread is not None:
                raise RuntimeError("Scheduler already started")
            self.thread = Thread(target=self._loop, name="beverage-cloud-sync", daemon=True)
            self.thread.start()

    def _loop(self):
        delay = self.interval
        while not self.stop_event.is_set():
            try:
                self.status = "syncing"
                self.run_batch()
                self.status = "idle"
                delay = self.interval
            except Exception:
                self.status = "retry_pending"
                delay = min(self.max_delay, delay * 2)
            self.stop_event.wait(delay)
        self.status = "stopped"

    def stop(self, timeout=30):
        self.stop_event.set()
        with self.lock:
            thread = self.thread
        if thread is not None:
            thread.join(timeout)
            if thread.is_alive():
                raise TimeoutError("Synchronization still running; workspace switch must wait")
        self.status = "stopped"
