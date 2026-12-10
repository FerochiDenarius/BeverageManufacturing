"""Privacy-limited diagnostic adapter. Suite owns SDK enrollment and queue."""
from dataclasses import dataclass
from typing import Protocol
from uuid import uuid4

SERVICES = frozenset({"gateway", "supervisor", "production", "inventory",
    "quality", "sales", "distribution", "finance", "reporting", "synchronization",
    "business", "identity"})
CODES = frozenset({"START_FAILED", "HEALTH_FAILED", "PROCESS_EXITED",
    "RESTART_FAILED", "EVENT_DELIVERY_FAILED", "DATABASE_UNAVAILABLE",
    "AUTHORITY_UNAVAILABLE"})


@dataclass(frozen=True)
class Diagnostic:
    event_id: str
    service: str
    code: str


class SuiteDiagnosticSink(Protocol):
    def enqueue(self, event: Diagnostic) -> None: ...


def report(sink: SuiteDiagnosticSink | None, service: str, code: str,
           event_id: str | None = None) -> bool:
    if service not in SERVICES or code not in CODES:
        raise ValueError("Unsupported diagnostic")
    from uuid import UUID
    identifier = str(UUID(event_id)) if event_id is not None else str(uuid4())
    if sink is None:
        return False
    try:
        sink.enqueue(Diagnostic(identifier, service, code))
        return True
    except Exception:
        return False
