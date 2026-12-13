# Suite integration contracts

Reference: YenkasaBusinessSuite dev/school-management-v0.1.14, services/local-api/app/main.py (require_school_actor, require_hq, require_actor, ensure_developer_console_enrollment, sync_installation_to_developer_console), packages/yenkasa-telemetry-sdk/README.md.

IdentityAuthority is a port, not an implemented remote identity service. Suite must implement session introspection using its existing authoritative account and activation records. Never trust renderer account IDs, role headers or permissions. Resolve fresh authorization for protected operations. Context must come from trusted workspace configuration and validated resource ownership. Explicit owner permissions and branch access must be assigned by Suite. Do not expose business endpoints until authenticated IPC and authority integration are verified. No fallback bypass.

SuiteDiagnosticSink is a port to the existing SDK's durable queue, not a new registration client. Suite must map the fixed diagnostic codes to SDK error events, preserving the event UUID, existing installation identity and application version. No raw exceptions, secrets, business data, MAC addresses or IP addresses. No independent enrollment. A false report result means not accepted; the caller must retain/retry if durable reporting is required. Supervisor wiring, durable local diagnostic spool, SDK mapping, secure transport and end-to-end tests remain pending.

No changes to Suite until v0.1.14 integration baseline is approved.
