"""Store Beverage catalog and stock movements in the inventory database."""
from alembic import op
import sqlalchemy as sa

revision = "0003_inventory_catalog"
down_revision = "0002_delivery"
branch_labels = None
depends_on = None


def upgrade():
    if op.get_context().config.attributes["service_name"] != "inventory":
        return
    op.create_table(
        "catalog_items",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("company_id", sa.String(36), nullable=False),
        sa.Column("branch_id", sa.String(36), nullable=False),
        sa.Column("kind", sa.String(12), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("identity", sa.String(400), nullable=False),
        sa.Column("category", sa.String(40), nullable=False),
        sa.Column("size", sa.String(60), nullable=False),
        sa.Column("unit", sa.String(40), nullable=False),
        sa.Column("supplier", sa.String(160), nullable=False),
        sa.Column("price_minor", sa.BigInteger(), nullable=False),
        sa.Column("stock_milli", sa.BigInteger(), nullable=False),
        sa.Column("reorder_milli", sa.BigInteger(), nullable=False),
        sa.CheckConstraint("kind IN ('product', 'material')"),
        sa.CheckConstraint("price_minor >= 0 AND stock_milli >= 0 AND reorder_milli >= 0"),
        sa.UniqueConstraint("company_id", "branch_id", "kind", "identity"),
    )
    op.create_table(
        "inventory_moves",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("item_id", sa.String(36), sa.ForeignKey("catalog_items.id"), nullable=False),
        sa.Column("actor_id", sa.String(80), nullable=False),
        sa.Column("quantity_milli", sa.BigInteger(), nullable=False),
        sa.Column("result_milli", sa.BigInteger(), nullable=False),
        sa.Column("reason", sa.String(200), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False),
        sa.CheckConstraint("quantity_milli != 0 AND result_milli >= 0"),
    )
    op.create_index("ix_inventory_moves_item_id", "inventory_moves", ["item_id"])


def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
