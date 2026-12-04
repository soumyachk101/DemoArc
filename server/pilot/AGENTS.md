# server/pilot/

> L2 | Parent: ../AGENTS.md

- `domain.ts` shares scoped membership queries, transaction boundaries, and audit inserts across pilot services.
- `http.ts` checks sessions and write origins, bounds JSON parsing, and returns safe errors and retry headers.
- `events.ts` controls membership, invites, the publication window, unlisted directory, and organizer counts.
- `demos.ts` owns draft versions, publication, takedown, archival, and preview. Revision hashes use UTF-8 JSON with recursively sorted object keys and preserved array order.
- `runs.ts` reads published revisions, binds starts to a scoped browser token, and stores action receipts while locking demo before run.
- `limits.ts` stores shared minute buckets keyed by hashed demo, session, or subject identifiers.
- `reports.ts` stores fixed-category reports and restricts the review queue to each event’s organizer.

[PROTOCOL]: Update this header on change, then check AGENTS.md
