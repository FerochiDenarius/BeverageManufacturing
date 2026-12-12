"""Preserve unknown legacy costs and journal atomic inventory transactions."""
from alembic import op
import sqlalchemy as sa

revision = "0005_inventory_cost"
down_revision = "0004_catalog_sync"
branch_labels = None
depends_on = None

def upgrade():
    if op.get_context().config.attributes["service_name"] != "inventory":
        return
    op.add_column("catalog_items", sa.Column("cost_minor", sa.BigInteger(), nullable=True))
    op.create_table(
        "inventory_transactions",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("company_id", sa.String(36), nullable=False),
        sa.Column("branch_id", sa.String(36), nullable=False),
        sa.Column("actor_id", sa.String(80), nullable=False),
        sa.Column("payload", sa.Text(), nullable=False),
        sa.Column("result", sa.Text(), nullable=False),
    )

def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
