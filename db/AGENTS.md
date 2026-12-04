# db/

> L2 | Parent: ../AGENTS.md

- `migrate.ts` loads numbered SQL files and compares their SHA-256 checksums to schema history. An advisory transaction lock serializes migration runs.
- `migrations/001_identity.sql` creates private Better Auth storage. The domain refers to identities by subject ID.
- `migrations/002_domain.sql` creates event, demo, run, and audit tables. Composite keys bind revision pointers and pinned runs to their demo.
- `migrations/003_public_play.sql` adds scoped start keys, shared request counters, and daily run totals.
- `migrations/004_demo_reports.sql` adds the private demo review queue.
- `retain.ts` expires leases, atomically rolls expired raw cohorts into UTC counts, and prunes old counters.

[PROTOCOL]: Update this header on change, then check AGENTS.md
