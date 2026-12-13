"""Single-runner cloud synchronization batch. Host owns scheduling and credentials."""
from sqlalchemy.orm import Session
from cloud_delivery import pending_events, acknowledge
from cloud_postgres import deliver

def synchronize_batch(engine, connection_factory, *, workspace_id, company_id, branch_id, association_id, limit=100):
    """Use a verified association and a dedicated connection factory supplied by host.
    Run one batch at a time per association; retry failures on the next scheduled run.
    """
    with Session(engine) as session:
        events = pending_events(session, workspace_id=workspace_id, company_id=company_id,
            branch_id=branch_id, association_id=association_id, limit=limit)
    completed = 0
    if not events:
        return {"selected": 0, "acknowledged": 0}
    connection = connection_factory()
    try:
        for event in events:
            receipt = deliver(connection, event, association_id)
            with Session(engine) as session, session.begin():
                acknowledge(session, event, association_id, receipt)
            completed += 1
    finally:
        connection.close()
    return {"selected": len(events), "acknowledged": completed}
