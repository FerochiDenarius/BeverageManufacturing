"""Product and raw-material records owned by the inventory worker."""
import json
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal
from uuid import UUID, uuid4, uuid5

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
    session.execute(text("UPDATE catalog_items SET stock_milli = :balance, cost_minor = CASE WHEN :change > 0 THEN NULL ELSE cost_minor END WHERE id = :item"),
                    {"balance": balance, "item": item_id, "change": change})
    record_move(session, workspace, scope, item_id, move_id, change, balance, adjustment.reason)
    return {"movementId": move_id, "stock": balance / 1000}


class StockLine(CatalogPayload):
    itemId: UUID
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)


class StockTransaction(CatalogPayload):
    requestId: UUID
    kind: Literal["production", "sale", "receipt"]
    inputs: list[StockLine] = Field(default_factory=list, max_length=200)
    output: StockLine | None = None
    unitCost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    conversionCost: Decimal = Field(default=Decimal(0), ge=0, max_digits=12, decimal_places=2)


def transact(session, workspace, scope, params, expected_kind):
    tx = StockTransaction.model_validate(scope.payload)
    if tx.kind != expected_kind:
        raise HTTPException(422, "Transaction kind mismatch")
    if tx.kind == "production" and (not tx.inputs or not tx.output or tx.unitCost is not None):
        raise HTTPException(422, "Production requires materials and finished output")
    if tx.kind == "sale" and (not tx.inputs or tx.output or tx.unitCost is not None or tx.conversionCost):
        raise HTTPException(422, "Sale requires finished product quantities")
    if tx.kind == "receipt" and (tx.inputs or not tx.output or tx.unitCost is None or tx.conversionCost):
        raise HTTPException(422, "Receipt requires material quantity and acquisition cost")
    identifier = str(tx.requestId)
    payload = json.dumps(tx.model_dump(mode="json"), sort_keys=True)
    previous = session.execute(text("SELECT * FROM inventory_transactions WHERE id=:id"), {"id":identifier}).mappings().first()
    if previous:
        if (previous["company_id"], previous["branch_id"], previous["actor_id"], previous["payload"]) != (scope.companyId, scope.branchId, scope.accountId, payload):
            raise HTTPException(409, "Transaction identifier already used")
        return json.loads(previous["result"])
    seen = set()
    total_cost = Decimal(0)
    known = True
    changes = []
    def load(line, kind):
        item_id = str(line.itemId)
        if item_id in seen:
            raise HTTPException(422, "Duplicate transaction item")
        seen.add(item_id)
        row = session.execute(text("SELECT * FROM catalog_items WHERE id=:id AND company_id=:company AND branch_id=:branch AND kind=:kind"), {**params,"id":item_id,"kind":kind}).mappings().first()
        if row is None:
            raise HTTPException(404, "Inventory item unavailable")
        return row
    for line in tx.inputs:
        row = load(line, "material" if tx.kind == "production" else "product")
        qty = int(line.quantity * 1000)
        if row["stock_milli"] < qty:
            raise HTTPException(409, "Insufficient stock")
        if row["cost_minor"] is None:
            known = False
        else:
            total_cost += Decimal(row["cost_minor"]) * qty / 1000
        changes.append((row, -qty, row["cost_minor"]))
    if tx.output:
        row = load(tx.output, "product" if tx.kind == "production" else "material")
        qty = int(tx.output.quantity * 1000)
        incoming = tx.unitCost * 100 if tx.kind == "receipt" else ((total_cost + tx.conversionCost * 100) * 1000 / qty if known else None)
        old_qty = row["stock_milli"]
        cost = None
        if incoming is not None and (not old_qty or row["cost_minor"] is not None):
            cost = int(((Decimal(row["cost_minor"] or 0) * old_qty + incoming * qty) / (old_qty + qty)).quantize(Decimal(1), rounding=ROUND_HALF_UP))
        changes.append((row, qty, cost))
    result = {"transactionId": identifier, "movements": []}
    for row, change, cost in changes:
        balance = row["stock_milli"] + change
        if not 0 <= balance <= 999_999_999_999 or (cost is not None and not 0 <= cost <= 999_999_999_999):
            raise HTTPException(409, "Inventory limits exceeded")
        session.execute(text("UPDATE catalog_items SET stock_milli=:balance,cost_minor=:cost WHERE id=:id"), {"balance":balance,"cost":cost,"id":row["id"]})
        move_id = str(uuid5(tx.requestId, row["id"]))
        record_move(session, workspace, scope, row["id"], move_id, change, balance, tx.kind + ":" + identifier)
        result["movements"].append({"movementId":move_id,"itemId":row["id"],"stock":balance/1000})
    session.execute(text("INSERT INTO inventory_transactions (id,company_id,branch_id,actor_id,payload,result) VALUES (:id,:company,:branch,:actor,:payload,:result)"), {**params,"id":identifier,"actor":scope.accountId,"payload":payload,"result":json.dumps(result)})
    return result


def valuation(session, params):
    rows = session.execute(text("SELECT kind,stock_milli,cost_minor FROM catalog_items WHERE company_id=:company AND branch_id=:branch"), params).mappings()
    totals = {"product":Decimal(0),"material":Decimal(0)}
    unknown = 0
    for row in rows:
        if row["stock_milli"] and row["cost_minor"] is None:
            unknown += 1
        elif row["cost_minor"] is not None:
            totals[row["kind"]] += Decimal(row["stock_milli"]) * row["cost_minor"] / 100000
    return {"finishedGoods":str(totals["product"].quantize(Decimal(".01"),rounding=ROUND_HALF_UP)), "rawMaterials":str(totals["material"].quantize(Decimal(".01"),rounding=ROUND_HALF_UP)), "unknownCostItems":unknown}


def install_catalog_routes(app, engine, workspace, token):
    operations = {"list-products": "product", "create-product": "product",
                  "list-materials": "material", "create-material": "material",
                  "list-movements": "", "adjust-stock": "", "complete-production": "", "finalize-sale": "", "receive-materials": "", "inventory-valuation": ""}

    @app.post("/internal/inventory/{operation}")
    def inventory_operation(operation: str, scope: CatalogScope, request: Request):
        require_service_token(request, token)
        if operation not in operations:
            raise HTTPException(404, "Unknown inventory operation")
        kind = operations[operation]
        params = {"company": scope.companyId, "branch": scope.branchId, "kind": kind}
        try:
            with Session(engine) as session, session.begin():
                if operation == "inventory-valuation":
                    return valuation(session, params)
                if operation == "list-movements":
                    rows = session.execute(text("""SELECT m.id, m.created_at, i.name, m.quantity_milli, m.reason
                        FROM inventory_moves m JOIN catalog_items i ON i.id = m.item_id
                        WHERE i.company_id = :company AND i.branch_id = :branch
                        ORDER BY m.created_at DESC, m.id"""), params)
                    return [{"id": move.id, "date": move.created_at[:10], "item": move.name,
                             "type": {"production":"Production","sale":"Sale","receipt":"Purchase"}.get(move.reason.split(":")[0], "Adjustment"), "quantity": move.quantity_milli / 1000,
                             "reference": move.reason, "branch": scope.branchId} for move in rows]
                if operation.startswith("list-"):
                    rows = session.execute(text("""SELECT * FROM catalog_items WHERE company_id = :company
                        AND branch_id = :branch AND kind = :kind ORDER BY name, id"""), params)
                    return [item_payload(row) for row in rows.mappings()]
                # Serialize the existing-stock check and movement write across concurrent requests.
                session.execute(text("BEGIN IMMEDIATE"))
                if operation in ("complete-production", "finalize-sale", "receive-materials"):
                    return transact(session, workspace, scope, params, {"complete-production":"production","finalize-sale":"sale","receive-materials":"receipt"}[operation])
                if operation == "adjust-stock":
                    return adjust(session, workspace, scope, params)
                return create_item(session, workspace, scope, kind, params)
        except ValidationError:
            raise HTTPException(422, "Invalid inventory data") from None
        except IntegrityError as error:
            if getattr(error.orig, "sqlite_errorname", "") == "SQLITE_CONSTRAINT_UNIQUE":
                raise HTTPException(409, "This item already exists at this location") from None
            raise
