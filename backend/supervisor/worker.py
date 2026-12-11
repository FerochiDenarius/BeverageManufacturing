"""Development worker. Bind an OS-assigned port without a probe/bind race."""
import argparse
import os
import json
import socket
import sys
from threading import Event, Thread
from pathlib import Path
from shared.migrate import upgrade
import uvicorn
from fastapi import FastAPI, Request, HTTPException
from catalog_sync import CATALOG_EVENT_TOPICS, record_catalog_event
from inventory_catalog import install_catalog_routes
from sqlalchemy.orm import Session
from shared.storage import service_engine
from shared.events import consume
from shared.service_security import require_service_token


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--name", required=True)
    parser.add_argument("--generation", required=True)
    args = parser.parse_args()
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    token = os.environ.pop('YENKASA_INTERNAL_TOKEN', '')
    if not token:
        raise RuntimeError('Internal credential required')

    parent_closed = Event()
    def watch_parent():
        try:
            while sys.stdin.buffer.read(4096):
                pass
        finally:
            parent_closed.set()
    Thread(target=watch_parent, daemon=True).start()

    upgrade(args.name, Path(os.environ['YENKASA_DATA_DIR']))

    engine = service_engine(args.name)
    workspace_id = os.environ["YENKASA_WORKSPACE_ID"]
    if args.name == "inventory":
        install_catalog_routes(app, engine, workspace_id, token)

    @app.post("/internal/events")
    def receive(request: Request, event: dict):
        require_service_token(request, token)
        topic = event.get("topic")
        if topic == "infrastructure.probe":
            handler = lambda session, envelope: None
        elif args.name == "synchronization" and isinstance(topic, str) and topic in CATALOG_EVENT_TOPICS:
            handler = record_catalog_event
        else:
            raise HTTPException(422, "Unsupported event topic")
        try:
            with Session(engine) as session, session.begin():
                consume(session, workspace_id, event, handler)
        except (ValueError, KeyError, TypeError):
            raise HTTPException(422, "Invalid event") from None
        return {"event_id": event["id"], "committed": True}

    @app.get("/health")
    def health(request: Request):
        require_service_token(request, token)
        return {"status": "ok", "service": args.name, "generation": args.generation}

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(128)
        print(json.dumps({"port": listener.getsockname()[1]}), flush=True)
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        def shutdown():
            parent_closed.wait()
            server.should_exit = True
        Thread(target=shutdown, daemon=True).start()
        try:
            if not parent_closed.is_set():
                server.run(sockets=[listener])
        finally:
            engine.dispose()


if __name__ == "__main__":
    main()
