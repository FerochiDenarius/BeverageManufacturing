"""Periodic lifecycle monitoring with a single serialized controller."""
from threading import Event, Lock, Thread
import logging


class Monitor:
    def __init__(self, supervisor, interval=2.0):
        if interval <= 0:
            raise ValueError("Positive interval required")
        self.supervisor = supervisor
        self.interval = interval
        self.lock = Lock()
        self.stop_event = Event()
        self.thread = None

    def start_service(self, name):
        with self.lock:
            return self.supervisor.start(name)

    def start(self):
        if self.thread is not None:
            raise RuntimeError("Monitor already started")
        self.thread = Thread(target=self._run, daemon=True)
        self.thread.start()

    def _run(self):
        while not self.stop_event.wait(self.interval):
            try:
                with self.lock:
                    self.supervisor.poll()
            except Exception:
                logging.getLogger(__name__).error("Service monitoring failed")

    def close(self):
        self.stop_event.set()
        if self.thread is not None:
            self.thread.join()
        with self.lock:
            self.supervisor.close()
