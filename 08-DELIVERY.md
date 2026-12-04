# Build sequence, release and runbook
| Phase | Deliverable | Gate |
|---|---|---|
| P0 Foundation | Inventory, toolchain, package scripts, migrations, dev database, auth adapter | App boots and DB migrates from empty; record baseline |
| P1 Runner | Schema, graph validator, pure runner and sample | Q01–Q02; fixture reaches two outcomes |
| P2 Vertical slice | One event, invitation, editor, publish, /d/:slug, incognito run | Q03, Q08 pass in browser |
| P3 Reliability | Versioning, unpublish, expiry, retention, limits, dedupe | Q04–Q07, session UX and mobile Q09 |
| P4 Pilot ops | Directory, aggregates, staging config and runbook | Q10–Q11, second-device manual acceptance |
| P5 Launch decision | Build/test evidence, pilot brief and task ledger | No public deploy without authorization; real invitees and domain are external gates |
## Configuration and deployment
Required by chosen adapter: DATABASE_URL, APP_ORIGIN, AUTH_SECRET and allowed auth provider configuration. Document placeholders in .env.example, never actual credentials. Dev uses disposable DB/seed, staging has its own DB, production separate. Add a liveness endpoint and a readiness check which confirms DB accessibility without exposing details. Provision TLS, set a spend limit before any paid infrastructure, and avoid third-party analytics for pilot.
## Operational procedures
Before event: publish fixture to staging, verify incognito, check invite expiry and test-takedown with organizer. During event: monitor run start errors, timeouts, empty aggregates and completion count separate from admin previews. Incident: disable event publishing or unpublish affected demo, retain minimal redacted request ID, recover last known good version, and replay synthetic test. Roll back application first if schema is backward compatible; never drop tables or rerun destructive migrations against pilot data. Record time and verify outcome.

### Staging acceptance

1. Use the authorized HTTPS staging origin and its own PostgreSQL database. Supply `DATABASE_URL`, `APP_ORIGIN`, `AUTH_SECRET`, and comma-separated `PILOT_ORGANIZER_SUBJECTS` through the runtime secret and configuration store. Keep `AUTH_SECRET` consistent across replicas. Route `/health/live` and `/health/ready` to separate service probes.
2. Take a database backup and restore it into an isolated database. Run `npm ci`, `npm run db:migrate`, `npm run build`, and `npm run start` against the staging configuration. Run migrations once again and confirm that schema history is current. Keep the prior compatible application release available.
3. Verify the HTTPS session and run cookies, noindex, CSP, redacted 429 responses, and a private report and takedown with a synthetic demo. Confirm both branches with a signed-out browser on a second physical device. Record status codes, sample outcome IDs, and readiness. Keep invitation URLs and account details out of the ledger.
4. Schedule `npm run db:retain` daily. Alert on a nonzero exit and record the last successful purge time. HTTP 500 sampling records only an error code and request ID. During the pilot, record sample run starts, completions, and probe failures separately from organizer previews.
5. Exercise application rollback with a saved synthetic draft. Restore the previous compatible application release over the upgraded schema, reopen the draft, and record the result. If the database itself needs recovery, restore the last verified backup into a separate database and validate there before switching traffic.
