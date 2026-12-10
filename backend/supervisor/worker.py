"""Development worker. Bind an OS-assigned port without a probe/bind race."""
import argparse
import os
import json
import socket
from pathlib import Path
from shared.migrate import upgrade
import uvicorn
from fastapi import FastAPI, Request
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

    upgrade(args.name, Path(os.environ['YENKASA_DATA_DIR']))

    @app.get("/health")
    def health(request: Request):
        require_service_token(request, token)
        return {"status": "ok", "service": args.name, "generation": args.generation}

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(("127.0.0.1", 0))
        listener.listen(128)
        print(json.dumps({"port": listener.getsockname()[1]}), flush=True)
        uvicorn.Server(uvicorn.Config(app, log_level="warning")).run(sockets=[listener])


if __name__ == "__main__":
    main()
