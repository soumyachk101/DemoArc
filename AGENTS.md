# Repository instructions
Build only the approved MVP in this pack. If this is an existing checkout, inventory it first and keep the user's unrelated changes. Never deploy, publish, push, or create paid infrastructure without authorization.
Prefer a fully working vertical slice. Do not count placeholders, mocked production success, screenshots or a scaffold as feature completion. Tests may use fixtures; the public product must correctly label fixture-backed behavior.
Use the current verified stable dependencies compatible with the runtime and commit a lockfile. Never log secrets, IPs in application analytics, raw uploads, student emails beyond private identity, or private event rosters.
Update 11-PROGRESS.md after every phase with tool results, state, and exact next action. If interrupted, inspect Git status and the ledger before resuming. Do not duplicate a completed phase or reset changes.

## Project map

Node 22.22.3 + TypeScript 6.0.3 + Next.js 16.5.0 + React 19.3.1 + PostgreSQL 14.24 (local baseline) + Better Auth 1.7.29.

- `app/` contains the private event workspace, studio, public player, directory, reporting, identity, and health routes.
- `server/` owns identity, the database connection pool, the pure runner, and the pilot services.
- `db/` owns forward-only SQL, migration history, and the scheduled retention command.
- `contracts/` and `fixtures/` supply the revision schema and synthetic sample for the runner.
- `tests/` exercises the browser and HTTP acceptance paths against disposable PostgreSQL.
- `proxy.ts` issues per-request CSP nonces. `next.config.ts` applies shared HTTP security headers.
- `package.json` and `package-lock.json` pin the runtime and package scripts. `.env.example` lists the server configuration keys.
