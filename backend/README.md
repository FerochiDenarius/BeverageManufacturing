# Beverage Manufacturing backend

Status: foundation only; not integrated with Business Suite.
Target integration baseline: Business Suite v0.1.14, pending release verification.

Architecture: independently executable FastAPI services, with a local gateway and desktop-managed supervisor. Reuse Suite identity, activation, business profile and licensing through explicit adapters; do not create competing authorities.

Services own their SQLite data and migrations. Cross-service writes use durable outbox/inbox events, idempotency and reconciliation. Production confirmation must not be reported as fully posted until required inventory effects are acknowledged. Reporting uses read models. Cloud synchronization must preserve workspace and organization isolation.

No production credentials, external broker or Docker requirement. Bind local processes to loopback and require authenticated service calls before exposing business operations. Gateway and supervisor integration, secure IPC, port allocation, coordinated backup/restore, packaging and upgrades remain pending.

## Development
From backend/, create a Python virtual environment, install requirements.txt, run python -m pytest, and start the foundation gateway with python -m uvicorn gateway.main:app --host 127.0.0.1 --port 8765. This is a development-only health endpoint; it does not indicate Suite integration readiness.
