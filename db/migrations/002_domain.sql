-- [INPUT]: Uses stable identity subjects and the entities in 03-DATA.md.
-- [OUTPUT]: Creates event, authoring, public run, and audit tables with ownership and revision constraints.
-- [POS]: Keeps run history and demo publication scoped to their owning demo.
-- [PROTOCOL]: Update this header on change, then check AGENTS.md

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_subject text NOT NULL,
  slug text NOT NULL UNIQUE,
  private_title text NOT NULL,
  public_title text NOT NULL,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events (id),
  token_hash bytea NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_by text,
  consumed_at timestamptz,
  CHECK ((consumed_by IS NULL) = (consumed_at IS NULL))
);

CREATE TABLE memberships (
  event_id uuid NOT NULL REFERENCES events (id),
  subject_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('organizer', 'builder')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (event_id, subject_id)
);

CREATE TABLE demos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events (id),
  owner_subject text NOT NULL,
  public_slug text NOT NULL UNIQUE,
  visibility text NOT NULL DEFAULT 'draft'
    CHECK (visibility IN ('draft', 'published', 'unpublished', 'archived')),
  current_revision_id uuid,
  draft_version integer NOT NULL DEFAULT 1 CHECK (draft_version > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (event_id, owner_subject) REFERENCES memberships (event_id, subject_id),
  CHECK (visibility <> 'published' OR current_revision_id IS NOT NULL)
);
CREATE INDEX demos_event_owner_idx ON demos (event_id, owner_subject);

CREATE TABLE demo_drafts (
  demo_id uuid PRIMARY KEY REFERENCES demos (id),
  payload jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE demo_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_id uuid NOT NULL REFERENCES demos (id),
  revision_number integer NOT NULL CHECK (revision_number > 0),
  schema_version integer NOT NULL CHECK (schema_version > 0),
  payload jsonb NOT NULL,
  payload_sha256 bytea NOT NULL CHECK (octet_length(payload_sha256) = 32),
  published_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (demo_id, revision_number),
  UNIQUE (demo_id, id)
);

ALTER TABLE demos ADD CONSTRAINT demos_current_revision_fk
  FOREIGN KEY (id, current_revision_id) REFERENCES demo_revisions (demo_id, id);

CREATE TABLE runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_id uuid NOT NULL,
  revision_id uuid NOT NULL,
  token_hash bytea NOT NULL UNIQUE,
  current_step_id text NOT NULL,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'completed', 'invalidated', 'expired')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  FOREIGN KEY (demo_id, revision_id) REFERENCES demo_revisions (demo_id, id),
  CHECK ((state = 'completed') = (completed_at IS NOT NULL))
);
CREATE INDEX runs_expiry_idx ON runs (expires_at);
CREATE INDEX runs_demo_created_idx ON runs (demo_id, created_at);

CREATE TABLE run_actions (
  run_id uuid NOT NULL REFERENCES runs (id) ON DELETE CASCADE,
  request_key uuid NOT NULL,
  action_fingerprint bytea NOT NULL,
  resulting_receipt jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (run_id, request_key)
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events (id),
  actor_subject text,
  type text NOT NULL CHECK (type IN (
    'event_created', 'event_opened', 'event_closed', 'invite_created', 'invite_redeemed',
    'draft_created', 'draft_updated', 'demo_published', 'demo_unpublished', 'demo_archived',
    'retention_purged'
  )),
  affected_id uuid NOT NULL,
  outcome text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_event_created_idx ON audit_events (event_id, created_at);
