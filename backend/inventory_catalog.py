"""Product and raw-material records owned by the inventory worker."""
from datetime import datetime, timezone
from decimal import Decimal
from typing import Literal
from uuid import UUID, uuid4

from fastapi import HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from shared.delivery import publish
from shared.service_security import require_service_token


class CatalogPayload(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CatalogScope(CatalogPayload):
    companyId: str = Field(min_length=1, max_length=36)
    branchId: str = Field(min_length=1, max_length=36)
    accountId: str = Field(min_length=1, max_length=80)
    payload: dict


class NewProduct(CatalogPayload):
    name: str = Field(min_length=1, max_length=160)
    category: Literal["Water", "Drink", "Packaging"]
    size: str = Field(min_length=1, max_length=60)
    unit: str = Field(min_length=1, max_length=40)
    price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)


class NewMaterial(CatalogPayload):
    name: str = Field(min_length=1, max_length=160)
    category: Literal["Ingredient", "Packaging", "Process"]
    unit: str = Field(min_length=1, max_length=40)
    supplier: str = Field(min_length=1, max_length=160)
    stock: Decimal = Field(ge=0, max_digits=12, decimal_places=3)
    reorderLevel: Decimal = Field(ge=0, max_digits=12, decimal_places=3)


class Adjustment(CatalogPayload):
    requestId: UUID
    itemId: UUID
    itemType: Literal["product", "material"]
    quantity: Decimal = Field(max_digits=12, decimal_places=3)
    reason: str = Field(min_length=1, max_length=200)


def item_payload(row):
    stock = row["stock_milli"] / 1000
    status = "Out of Stock" if row["stock_milli"] == 0 else (
        "Low Stock" if row["stock_milli"] <= row["reorder_milli"] else "In Stock"
    )
    result = {"id": row["id"], "stock": stock, "status": status,
              "name": row["name"], "category": row["category"], "unit": row["unit"]}
    if row["kind"] == "product":
        return {**result, "sku": "PRD-" + row["id"].replace("-", "").upper(),
                "size": row["size"], "price": row["price_minor"] / 100}
    return {**result, "code": "MAT-" + row["id"].replace("-", "").upper(),
            "supplier": row["supplier"], "reorderLevel": row["reorder_milli"] / 1000}


def record_move(session, workspace, scope, item, move_id, quantity, balance, reason):
    created_at = datetime.now(timezone.utc).isoformat()
    session.execute(text("""INSERT INTO inventory_moves (id, item_id, actor_id, quantity_milli,
        result_milli, reason, created_at) VALUES (:id, :item, :actor, :quantity, :balance, :reason, :created)"""),
        {"id": move_id, "item": item, "actor": scope.accountId, "quantity": quantity,
         "balance": balance, "reason": reason, "created": created_at})
    publish(session, workspace, "inventory.stock-movement", {
        "movementId": move_id, "itemId": item, "branchId": scope.branchId, "companyId": scope.companyId,
        "quantityMilli": quantity, "balanceMilli": balance, "createdAt": created_at,
    }, ["synchronization"])


def create_item(session, workspace, scope, kind, params):
    if kind == "product":
        item = NewProduct.model_validate(scope.payload)
        size, supplier = item.size, ""
        price, stock, reorder = int(item.price * 100), 0, 0
    else:
        item = NewMaterial.model_validate(scope.payload)
        size, supplier = "", item.supplier
        price, stock, reorder = 0, int(item.stock * 1000), int(item.reorderLevel * 1000)
    identifier = str(uuid4())
    row = {**params, "id": identifier, "name": item.name, "category": item.category, "unit": item.unit,
           "identity": "\n".join((item.name.casefold(), size.casefold(), item.unit.casefold())),
           "size": size, "supplier": supplier, "price_minor": price, "stock_milli": stock, "reorder_milli": reorder}
    session.execute(text("""INSERT INTO catalog_items (id, company_id, branch_id, kind, name, identity,
        category, unit, size, supplier, price_minor, stock_milli, reorder_milli)
        VALUES (:id, :company, :branch, :kind, :name, :identity, :category, :unit, :size,
        :supplier, :price_minor, :stock_milli, :reorder_milli)"""), row)
    publish(session, workspace, "inventory.catalog-created", {**item_payload(row),
        "branchId": scope.branchId, "companyId": scope.companyId}, ["synchronization"])
    if stock:
        record_move(session, workspace, scope, identifier, str(uuid4()), stock, stock, "Opening stock")
    return item_payload(row)


def adjust(session, workspace, scope, params):
    adjustment = Adjustment.model_validate(scope.payload)
    change = int(adjustment.quantity * 1000)
    if not change:
        raise HTTPException(422, "Stock adjustment must change the quantity")
    item_id, move_id = str(adjustment.itemId), str(adjustment.requestId)
    row = session.execute(text("""SELECT stock_milli FROM catalog_items
        WHERE id = :id AND company_id = :company AND branch_id = :branch AND kind = :kind"""),
        {**params, "id": item_id, "kind": adjustment.itemType}).first()
    if row is None:
        raise HTTPException(404, "Inventory item unavailable")
    existing = session.execute(text("""SELECT item_id, actor_id, quantity_milli, reason, result_milli
        FROM inventory_moves WHERE id = :id"""), {"id": move_id}).first()
    if existing is not None:
        if tuple(existing[:4]) != (item_id, scope.accountId, change, adjustment.reason):
            raise HTTPException(409, "Adjustment request has already been used")
        return {"movementId": move_id, "stock": existing.result_milli / 1000}
    balance = row.stock_milli + change
    if not 0 <= balance <= 999_999_999_999:
        raise HTTPException(409, "Adjustment would exceed the available stock limits")
    session.execute(text("UPDATE catalog_items SET stock_milli = :balance WHERE id = :item"),
                    {"balance": balance, "item": item_id})
    record_move(session, workspace, scope, item_id, move_id, change, balance, adjustment.reason)
    return {"movementId": move_id, "stock": balance / 1000}


def install_catalog_routes(app, engine, workspace, token):
    operations = {"list-products": "product", "create-product": "product",
                  "list-materials": "material", "create-material": "material",
                  "list-movements": "", "adjust-stock": ""}

    @app.post("/internal/inventory/{operation}")
    def inventory_operation(operation: str, scope: CatalogScope, request: Request):
        require_service_token(request, token)
        if operation not in operations:
            raise HTTPException(404, "Unknown inventory operation")
        kind = operations[operation]
        params = {"company": scope.companyId, "branch": scope.branchId, "kind": kind}
        try:
            with Session(engine) as session, session.begin():
                if operation == "list-movements":
                    rows = session.execute(text("""SELECT m.id, m.created_at, i.name, m.quantity_milli, m.reason
                        FROM inventory_moves m JOIN catalog_items i ON i.id = m.item_id
                        WHERE i.company_id = :company AND i.branch_id = :branch
                        ORDER BY m.created_at DESC, m.id"""), params)
                    return [{"id": move.id, "date": move.created_at[:10], "item": move.name,
                             "type": "Adjustment", "quantity": move.quantity_milli / 1000,
                             "reference": move.reason, "branch": scope.branchId} for move in rows]
                if operation.startswith("list-"):
                    rows = session.execute(text("""SELECT * FROM catalog_items WHERE company_id = :company
                        AND branch_id = :branch AND kind = :kind ORDER BY name, id"""), params)
                    return [item_payload(row) for row in rows.mappings()]
                # Serialize the existing-stock check and movement write across concurrent requests.
                session.execute(text("BEGIN IMMEDIATE"))
                if operation == "adjust-stock":
                    return adjust(session, workspace, scope, params)
                return create_item(session, workspace, scope, kind, params)
        except ValidationError:
            raise HTTPException(422, "Invalid inventory data") from None
        except IntegrityError as error:
            if getattr(error.orig, "sqlite_errorname", "") == "SQLITE_CONSTRAINT_UNIQUE":
                raise HTTPException(409, "This item already exists at this location") from None
            raise
