"""Durable cloud acknowledgements; existing events remain pending."""
from alembic import op
import sqlalchemy as sa

revision = "0006_cloud_delivery"
down_revision = "0005_inventory_cost"
branch_labels = None
depends_on = None

def upgrade():
    if op.get_context().config.attributes["service_name"] != "synchronization":
        return
    op.create_table("catalog_cloud_ack",
        sa.Column("workspace_id", sa.String(128), primary_key=True),
        sa.Column("event_id", sa.String(36), primary_key=True),
        sa.Column("association_id", sa.String(128), primary_key=True),
        sa.Column("acknowledged_at", sa.String(40), nullable=False),
        sa.ForeignKeyConstraint(["workspace_id", "event_id"], ["catalog_sync_journal.workspace_id", "catalog_sync_journal.event_id"]))

def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
