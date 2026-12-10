"""Development entry point for the Suite-owned Beverage runtime."""
import json
import os
from pathlib import Path
import socket
import sys
from threading import Event, Thread

from fastapi import FastAPI, Request
import uvicorn

from runtime import Runtime
from shared.service_security import require_service_token

INDUSTRY = "BEVERAGE_WATER_MANUFACTURING"
SERVICES = ("business", "production", "quality", "inventory", "sales",
            "distribution", "finance", "reporting", "synchronization")


def host_app(workspace_id, port, token, ready):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.get("/health")
    def health(request: Request):
        require_service_token(request, token)
        from fastapi import HTTPException
        if not ready():
            raise HTTPException(503, "Runtime unavailable")
        return {"port": port, "workspaceId": workspace_id, "industryId": INDUSTRY}

    return app


def main():
    token = os.environ.pop("YENKASA_INTERNAL_TOKEN", "")
    workspace_id = os.environ.get("YENKASA_WORKSPACE_ID", "")
    directory = Path(os.environ.get("YENKASA_DATA_DIR", ""))
    if not token or not workspace_id or not directory.is_absolute() or os.environ.get("YENKASA_WORKSPACE_INDUSTRY") != INDUSTRY:
        raise RuntimeError("Suite host context required")
    parent_closed = Event()

    def watch_parent():
        try:
            while sys.stdin.buffer.read(4096):
                pass
        finally:
            parent_closed.set()

    Thread(target=watch_parent, daemon=True).start()
    runtime = Runtime(directory, workspace_id, SERVICES)
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        try:
            runtime.start()
            if parent_closed.is_set():
                return
            def ready():
                monitor = runtime.monitor
                try:
                    return monitor is not None and all(
                        monitor.supervisor.discovery.resolve(name) is not None
                        for name in SERVICES
                    )
                except (KeyError, LookupError):
                    return False
            server = uvicorn.Server(uvicorn.Config(host_app(workspace_id, port, token, ready),
                                                   log_config=None, access_log=False))
            def shutdown():
                parent_closed.wait()
                server.should_exit = True
            Thread(target=shutdown, daemon=True).start()
            print(json.dumps({"port": port}), flush=True)
            server.run(sockets=[listener])
        finally:
            runtime.close()


if __name__ == "__main__":
    main()
