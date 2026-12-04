-- [INPUT]: Extends the public run and demo tables from 002_domain.sql.
-- [OUTPUT]: Stores start retry keys, shared request counters, and retained daily counts.
-- [POS]: Keeps replay protection and telemetry durable across application instances.
-- [PROTOCOL]: Update this header on change, then check AGENTS.md

ALTER TABLE runs ADD COLUMN browser_token_hash bytea,
  ADD COLUMN start_request_id uuid,
  ADD CHECK ((browser_token_hash IS NULL) = (start_request_id IS NULL)),
  ADD CHECK (browser_token_hash IS NULL OR octet_length(browser_token_hash) = 32),
  ADD UNIQUE (demo_id, browser_token_hash, start_request_id);

CREATE TABLE request_limits (
  scope text NOT NULL,
  budget_key bytea NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits > 0),
  PRIMARY KEY (scope, budget_key, window_start)
);
CREATE INDEX request_limits_window_idx ON request_limits (window_start);

CREATE TABLE demo_daily_metrics (
  demo_id uuid NOT NULL REFERENCES demos (id),
  cohort_day date NOT NULL,
  starts bigint NOT NULL CHECK (starts > 0),
  completed bigint NOT NULL CHECK (completed BETWEEN 0 AND starts),
  PRIMARY KEY (demo_id, cohort_day)
);
CREATE INDEX demo_daily_metrics_day_idx ON demo_daily_metrics (cohort_day);
