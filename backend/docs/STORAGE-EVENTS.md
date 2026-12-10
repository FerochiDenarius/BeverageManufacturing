# Storage and event foundation

Each supervisor-owned service receives YENKASA_DATA_DIR pointing to its own directory, and YENKASA_WORKSPACE_ID. The service opens only service.db in that directory. No cross-service SQL joins or writes. SQLite WAL, foreign keys, busy timeout and full synchronous commits are configured. Use SQLite backup API for coordinated backups, not raw copying of live WAL databases.

The outbox is committed in the same transaction as the producer's business change. The consumer's inbox marker and business change must commit together. Acknowledge only after consumer commit. Retrying after a lost acknowledgment must not repeat effects. Workspace IDs must be checked on every delivery.

Current primitives support one acknowledgment per event; multi-subscriber delivery tracking, authenticated transport, retry scheduling, dead letters, schema validation, ordering, and reconciliation remain pending. Do not enable production workflows until these are implemented. EventBase.metadata.create_all is used only in tests; production schema creation requires per-service Alembic migrations, not yet created. Service data directory is supplied by trusted supervisor, not renderer. No cloud credentials are persisted here.
