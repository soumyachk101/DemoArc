# Data model
Use idempotent migration execution with schema history and forward-only SQL. IDs below are UUIDs unless noted. Timestamps UTC. Keep auth users managed by auth adapter, store only stable subject IDs and membership.
| Entity | Fields and constraints |
|---|---|
| events | id, organizer_subject, slug unique, private_title, public_title, state, created_at |
| invites | id, event_id FK, token_hash unique, expires_at, consumed_by nullable, consumed_at; single-use |
| memberships | event_id + subject_id unique, role (organizer/builder), created_at |
| demos | id, event_id FK, owner_subject, public_slug unique random, visibility, current_revision_id nullable, draft_version positive, updated_at |
| demo_drafts | demo_id unique FK, payload JSONB, updated_at |
| demo_revisions | id, demo_id FK, revision_number, schema_version, payload immutable, payload_sha256, published_at; unique demo_id+revision_number |
| runs | id, demo_id, revision_id, token_hash unique, current_step_id, state, expires_at, created_at, completed_at nullable |
| run_actions | run_id+request_key unique, action_fingerprint, resulting_receipt JSONB, created_at |
| audit_events | event_id nullable, actor_subject nullable, type allowlist, affected_id, outcome, created_at; no payload blobs |
| request_limits | scope + hashed budget key + UTC minute, bounded hit count |
| demo_daily_metrics | demo_id + UTC start date, starts, completed |
| demo_reports | demo_id, private reporter subject, fixed reason category, created_at and reviewed_at |

Composite foreign keys tie revisions to their demos. Service transactions scope event access to organizers and draft changes to owners.

Revision hashes are SHA-256 over UTF-8 JSON. The serializer sorts object keys recursively and preserves array order. Anonymous start replay keys bind the demo ID, hashed browser token, and request UUID. The run token comes from a domain-separated HMAC and remains hashed at rest.

## Retention
Run/action rows 30 days then delete with FK cascade; daily derived aggregate counts retain 90 days. Derive daily totals once and reconcile before source purges. No IP or persistent cross-site identifiers in analytics. Invite tokens expire after 72 hours or at event closure, whichever first. Keep expired run state distinguishable only while needed operationally; periodic purge is explicitly monitored. Deletion/unpublish is audited without retaining public payload in audit records.
