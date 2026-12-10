"""Independent subscriber delivery records."""
from alembic import op
import sqlalchemy as sa

revision = "0002_delivery"
down_revision = "0001_events"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("event_delivery",
        sa.Column("event_id", sa.String(36), primary_key=True),
        sa.Column("subscriber", sa.String(64), primary_key=True),
        sa.Column("workspace_id", sa.String(128), nullable=False),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("attempts", sa.Integer(), nullable=False),
        sa.Column("next_attempt", sa.String(40), nullable=False),
        sa.Column("failure_code", sa.Text()))
    op.create_index("ix_event_delivery_workspace_id", "event_delivery", ["workspace_id"])


def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
