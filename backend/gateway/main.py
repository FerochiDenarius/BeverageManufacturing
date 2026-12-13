"""Development gateway foundation; no business routes registered yet."""
from fastapi import FastAPI

app = FastAPI(title="Beverage Manufacturing Gateway", docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "beverage-gateway"}


@app.get("/ready", status_code=503)
def readiness() -> dict[str, str]:
    return {"status": "not_ready", "reason": "service integration pending"}


from gateway.routing import InternalRouter, Route
from supervisor.manager import Supervisor


CATALOG_PERMISSIONS = {
    "list-products": "inventory_view", "create-product": "finished_goods_manage",
    "list-materials": "raw_material_view", "create-material": "raw_material_manage",
    "list-movements": "stock_movements_view", "adjust-stock": "stock_adjustments",
}


def attach_supervisor(supervisor: Supervisor) -> InternalRouter:
    """Host-only integration; no renderer-accessible proxy endpoint."""
    routes = {"production.health": Route("production", "/health")}
    routes.update({operation: Route("inventory", f"/internal/inventory/{operation}", "POST")
                   for operation in CATALOG_PERMISSIONS})
    router = InternalRouter(supervisor.discovery, supervisor.credentials, routes)
    app.state.internal_router = router
    return router
