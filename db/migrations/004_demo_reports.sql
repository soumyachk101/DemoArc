-- [INPUT]: Uses the existing demo and identity boundaries.
-- [OUTPUT]: Stores fixed-category reports and review state for event organizers.
-- [POS]: Keeps reports and reporter identity outside public demos and analytics.
-- [PROTOCOL]: Update this header on change, then check AGENTS.md

CREATE TABLE demo_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  demo_id uuid NOT NULL REFERENCES demos (id),
  reporter_subject text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('private_data', 'misleading', 'inappropriate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX demo_reports_open_idx ON demo_reports (demo_id, created_at) WHERE reviewed_at IS NULL;
CREATE UNIQUE INDEX demo_reports_open_reason_uq ON demo_reports (demo_id, reporter_subject, reason)
  WHERE reviewed_at IS NULL;
