"""Cloud replay boundary. Host supplies verified association and durable remote sink."""
from datetime import datetime, timezone
import json
from sqlalchemy import text


def pending_events(session, *, workspace_id, company_id, branch_id, association_id, limit=100):
    if not all(isinstance(v, str) and v.strip() for v in (workspace_id, company_id, branch_id, association_id)):
        raise ValueError("Verified workspace, company, branch and association required")
    if type(limit) is not int or not 1 <= limit <= 500:
        raise ValueError("Invalid batch size")
    rows = session.execute(text("""SELECT j.* FROM catalog_sync_journal j
        WHERE j.workspace_id=:workspace AND j.company_id=:company AND j.branch_id=:branch
        AND NOT EXISTS (SELECT 1 FROM catalog_cloud_ack a WHERE a.workspace_id=j.workspace_id
        AND a.event_id=j.event_id AND a.association_id=:association)
        ORDER BY j.received_at, j.event_id LIMIT :limit"""),
        dict(workspace=workspace_id, company=company_id, branch=branch_id, association=association_id, limit=limit)).mappings()
    return [{**dict(row), "payload":json.loads(row["payload"])} for row in rows]


def acknowledge(session, event, association_id, receipt):
    """Sink must commit idempotently before returning an exact identity receipt."""
    expected = {k:event[k] for k in ("workspace_id","event_id","company_id","branch_id")}
    expected["association_id"] = association_id
    if not isinstance(receipt, dict) or receipt.get("committed") is not True or any(receipt.get(k)!=v for k,v in expected.items()):
        raise ValueError("Cloud acknowledgement mismatch")
    session.execute(text("""INSERT OR IGNORE INTO catalog_cloud_ack
        (workspace_id,event_id,association_id,acknowledged_at)
        SELECT workspace_id,event_id,:association,:now FROM catalog_sync_journal
        WHERE workspace_id=:workspace AND event_id=:event AND company_id=:company AND branch_id=:branch"""),
        dict(workspace=event["workspace_id"],event=event["event_id"],company=event["company_id"],branch=event["branch_id"],association=association_id,now=datetime.now(timezone.utc).isoformat()))
