from threading import Event
from supervisor.monitor import Monitor


def test_periodic_monitoring():
    class Fake:
        def __init__(self):
            self.polled = Event()
            self.closed = False
        def poll(self):
            self.polled.set()
        def close(self):
            self.closed = True
    supervisor = Fake()
    monitor = Monitor(supervisor, interval=0.01)
    monitor.start()
    try:
        assert supervisor.polled.wait(2)
    finally:
        monitor.close()
    assert supervisor.closed
