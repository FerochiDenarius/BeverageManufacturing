from alembic import context
from shared.events import EventBase
from shared import delivery

connection = context.config.attributes["connection"]
context.configure(connection=connection, target_metadata=EventBase.metadata, compare_type=True)
with context.begin_transaction():
    context.run_migrations()
