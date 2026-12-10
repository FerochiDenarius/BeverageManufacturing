"""Development gateway foundation; no business routes registered yet."""
from fastapi import FastAPI

app = FastAPI(title="Beverage Manufacturing Gateway", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "beverage-gateway"}


@app.get("/ready", status_code=503)
def readiness() -> dict[str, str]:
    return {"status": "not_ready", "reason": "service integration pending"}
