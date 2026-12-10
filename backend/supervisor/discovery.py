"""Process-local discovery; never trust a renderer-supplied service URL."""
from dataclasses import dataclass
from threading import RLock


@dataclass(frozen=True)
class Endpoint:
    name: str
    port: int
    generation: str

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}"


class Discovery:
    def __init__(self):
        self._entries: dict[str, Endpoint] = {}
        self._lock = RLock()

    def publish(self, endpoint: Endpoint) -> None:
        if not 1 <= endpoint.port <= 65535:
            raise ValueError("Invalid port")
        with self._lock:
            self._entries[endpoint.name] = endpoint

    def resolve(self, name: str) -> Endpoint:
        with self._lock:
            return self._entries[name]

    def withdraw(self, name: str, generation: str) -> None:
        with self._lock:
            current = self._entries.get(name)
            if current and current.generation == generation:
                del self._entries[name]
