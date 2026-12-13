"""Initial service event tables."""
from alembic import op
import sqlalchemy as sa

revision = "0001_events"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("event_outbox",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("workspace_id", sa.String(128), nullable=False),
        sa.Column("topic", sa.String(128), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("payload", sa.Text(), nullable=False),
        sa.Column("created_at", sa.String(40), nullable=False),
        sa.Column("delivered_at", sa.String(40)))
    op.create_index("ix_event_outbox_delivered_at", "event_outbox", ["delivered_at"])
    op.create_table("event_inbox",
        sa.Column("workspace_id", sa.String(128), primary_key=True),
        sa.Column("event_id", sa.String(36), primary_key=True),
        sa.Column("received_at", sa.String(40), nullable=False))


def downgrade():
    raise RuntimeError("Restore a verified backup instead of destructive downgrade")
