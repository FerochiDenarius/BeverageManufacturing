"""PostgreSQL event transport. Use a host-provided, TLS-verified connection.
Provision schema and association through an authorized administrator, never from the renderer.
"""
import json

SCHEMA = """
CREATE TABLE IF NOT EXISTS beverage_cloud_associations (
 association_id text PRIMARY KEY, workspace_id text NOT NULL,
 company_id text NOT NULL, branch_id text NOT NULL,
 UNIQUE (association_id, workspace_id, company_id, branch_id)
);
CREATE TABLE IF NOT EXISTS beverage_cloud_events (
 association_id text NOT NULL, workspace_id text NOT NULL,
 company_id text NOT NULL, branch_id text NOT NULL,
 event_id uuid NOT NULL, topic text NOT NULL, payload jsonb NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (association_id, workspace_id, event_id),
 FOREIGN KEY (association_id, workspace_id, company_id, branch_id)
 REFERENCES beverage_cloud_associations (association_id, workspace_id, company_id, branch_id)
);
"""

def deliver(connection, event, association_id):
    """Connection must be dedicated to this operation and not in autocommit mode."""
    if connection.autocommit:
        raise ValueError("Transactional connection required")
    identity = (association_id, event["workspace_id"], event["company_id"], event["branch_id"])
    payload = json.dumps(event["payload"], allow_nan=False, sort_keys=True)
    if len(payload.encode()) > 16384:
        raise ValueError("Event exceeds transport limit")
    if event["payload"].get("companyId") != identity[2] or event["payload"].get("branchId") != identity[3]:
        raise ValueError("Event scope mismatch")
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1 FROM beverage_cloud_associations WHERE association_id=%s AND workspace_id=%s AND company_id=%s AND branch_id=%s FOR SHARE", identity)
            if cursor.fetchone() is None:
                raise PermissionError("Cloud association mismatch")
            cursor.execute("""INSERT INTO beverage_cloud_events
                (association_id,workspace_id,company_id,branch_id,event_id,topic,payload)
                VALUES (%s,%s,%s,%s,%s,%s,%s::jsonb)
                ON CONFLICT (association_id,workspace_id,event_id) DO NOTHING""",
                (*identity,event["event_id"],event["topic"],payload))
            cursor.execute("""SELECT company_id,branch_id,topic,payload FROM beverage_cloud_events
                WHERE association_id=%s AND workspace_id=%s AND event_id=%s""",
                (association_id,event["workspace_id"],event["event_id"]))
            row = cursor.fetchone()
            if row is None or tuple(row[:3]) != (identity[2],identity[3],event["topic"]) or row[3] != event["payload"]:
                raise ValueError("Conflicting cloud event identifier")
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    return {"committed":True,"association_id":association_id, **{k:event[k] for k in ("workspace_id","company_id","branch_id","event_id")}}
