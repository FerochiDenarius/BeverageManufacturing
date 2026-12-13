"""Retain inventory changes in the synchronization worker for later cloud delivery."""
from alembic import op
import sqlalchemy as sa

revision = "0004_catalog_sync"
down_revision = "0003_inventory_catalog"
branch_labels = None
depends_on = None


def upgrade():
    service = op.get_context().config.attributes["service_name"]
    if service == "inventory":
        op.execute("""INSERT OR IGNORE INTO event_delivery
            (event_id, subscriber, workspace_id, status, attempts, next_attempt)
            SELECT id, 'synchronization', workspace_id, 'PENDING', 0, created_at
            FROM event_outbox WHERE delivered_at IS NULL
            AND topic IN ('inventory.catalog-created', 'inventory.stock-movement')""")
    if service == "synchronization":
        op.create_table(
            "catalog_sync_journal",
            sa.Column("workspace_id", sa.String(128), primary_key=True),
            sa.Column("event_id", sa.String(36), primary_key=True),
            sa.Column("topic", sa.String(128), nullable=False),
            sa.Column("company_id", sa.String(36), nullable=False),
            sa.Column("branch_id", sa.String(36), nullable=False),
            sa.Column("payload", sa.Text(), nullable=False),
            sa.Column("received_at", sa.String(40), nullable=False),
        )


def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
