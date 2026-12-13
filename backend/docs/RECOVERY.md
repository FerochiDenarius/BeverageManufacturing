# Recovery foundation

References: Business Suite services/local-api/alembic/env.py, workspace_storage.py, and packages/yenkasa-telemetry-sdk/README.md on dev/school-management-v0.1.14.

Run shared Alembic baseline separately per service before ORM use. Fresh databases only; existing unversioned development databases need explicit schema validation/adoption. No automatic stamping or destructive downgrade. Domain-specific migrations and startup integration remain pending.

Snapshot only after host stops all writers and sync activity. SQLite backup API includes committed WAL data. Snapshot includes service.db files only, not host identity, credentials, diagnostic spool or cloud state. Restore creates a new directory, verifies workspace identity, hashes and SQLite integrity. Host must validate schema compatibility, reconcile cloud state and explicitly adopt it. No live overwrite. Manifest hashes detect corruption, not malicious tampering.

DiagnosticQueue persists allowlisted event UUID/service/code before handoff. One flusher per queue; sink must durably accept and deduplicate the same UUID before returning. Existing Suite SDK owns enrollment, credentials and network retry. No direct Developer Database access. Host wiring, periodic flush and spool size policy remain pending.
