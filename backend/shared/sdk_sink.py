"""Adapter for the host-owned v0.1.14 TelemetryClient."""
from .diagnostics import SERVICES, CODES


class SDKDiagnosticSink:
    def __init__(self, client):
        self.client = client

    def enqueue(self, event):
        if event.service not in SERVICES or event.code not in CODES:
            raise ValueError("Unsupported diagnostic")
        if not self.client.installation_id or not self.client.installation_key:
            raise RuntimeError("Existing Suite enrollment required")
        if not self.client.config.telemetry_enabled:
            raise RuntimeError("Telemetry disabled")
        # v0.1.14 report_error does not accept an event ID. Its internal
        # queue method does; pin this adapter to that contract.
        from yenkasa_telemetry.models import ErrorEvent, model_dict
        payload = model_dict(ErrorEvent(title=event.code, message=event.code,
            component="beverage." + event.service))
        self.client._queue("ERROR", payload, event.event_id)
        if self.client.event_status(event.event_id) is None:
            raise RuntimeError("SDK did not retain event")
