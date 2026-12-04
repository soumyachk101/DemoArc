# DemoArc

DemoArc turns a project task into an unlisted interactive simulation. Builders publish from an invitation-only workspace. Viewers play on sample data without an account.

## Specification pack

| File | Use |
|---|---|
| 01-PRD.md | Scope, user stories, acceptance |
| 02-TRD.md | Architecture, states, implementation boundaries |
| 03-DATA.md | Data model and ownership |
| 04-API.md | HTTP contracts and failure semantics |
| 05-UX.md | Screens, copy and accessibility |
| 06-SECURITY.md | Threat model and launch gates |
| 07-TEST-PLAN.md | Test matrix and verification |
| 08-DELIVERY.md | Build phases, deployment and incident runbook |
| 09-PILOT.md | Recruiting, measurement, stop rules |
| 10-BUSINESS.md | Distribution and commercial hypotheses |
| 11-PROGRESS.md | Implementation and verification ledger |
| contracts/demo-v1.schema.json | Structural revision contract |
| fixtures/sample-scam-demo.json | Safe sample that actually exercises choices |
## Run locally

Use Node 22.22.3, npm 10.9.8, and PostgreSQL 14 or newer. This example starts a disposable PostgreSQL instance on a private Unix socket. If you already have a disposable database, set `DATABASE_URL` to its URL and use the three npm commands at the end.

```sh
demoarc_pg_dir=$(mktemp -d /tmp/demoarc-pg.XXXXXX)
initdb -D "$demoarc_pg_dir/data" --auth=trust
pg_ctl -D "$demoarc_pg_dir/data" -l "$demoarc_pg_dir/postgres.log" \
  -o "-h '' -k '$demoarc_pg_dir' -p 55432" -w start
createdb -h "$demoarc_pg_dir" -p 55432 demoarc_dev
export DATABASE_URL="postgresql://localhost/demoarc_dev?host=$demoarc_pg_dir&port=55432"
export APP_ORIGIN=http://127.0.0.1:3000
export AUTH_SECRET=$(openssl rand -hex 32)
npm ci
npm run db:migrate
npm run dev
```

You can also put the three values in a local `.env.local` using `.env.example` as a template. Stop the disposable server with `pg_ctl -D "$demoarc_pg_dir/data" -w stop` after stopping the app.

- Open `/sign-up` and create the organizer account, then look up its own `user.id` through the signed-in `/api/auth/get-session` endpoint. Set `PILOT_ORGANIZER_SUBJECTS` to that ID and restart the app. Separate multiple authorized subject IDs with commas.
- Open the event workspace, create an invitation, and accept it in a separate browser context. Build from the synthetic draft, preview both branches, and use the publication review to share the unlisted link. In a signed-out context, complete a public run and refresh the organizer counts.
- `GET /health/live` returns HTTP 200 while the application can respond. `GET /health/ready` returns HTTP 200 if it can query PostgreSQL and HTTP 503 if it cannot.
- Run `npm run db:migrate` twice against an empty disposable database. The first run applies migrations 001–004. The second reports `Schema is current.`

### Optional Google sign-in

1. In Google Auth Platform, configure the consent screen and its audience, then create a **Web application** OAuth client. [Google OAuth setup](https://developers.google.com/identity/protocols/oauth2/web-server)
2. Register `<APP_ORIGIN>/api/auth/callback/google` as an authorized redirect URI. With the local origin above, enter exactly `http://127.0.0.1:3000/api/auth/callback/google`. Open DemoArc at that same origin.
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server environment or private `.env.local`, then restart the app. Both values enable **Continue with Google** at `/sign-in` and `/sign-up`. Successful sign-in returns to `/`.

Google sign-in uses the same organizer subject allowlist as email sign-in.

## Acceptance commands

- `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run build` run lint, type, graph, and production build checks.
- To run the browser suite, install its Chromium build with `npx playwright install chromium`. Start the app with `APP_ORIGIN=http://127.0.0.1:3312` and `npm run dev -- --port 3312` against disposable PostgreSQL. Run `npm run test:organizer -- "$demoarc_pg_dir/test-organizer.json"` to create a synthetic organizer. Restart the app with `PILOT_ORGANIZER_SUBJECTS` set to the file’s `subject`. Set `DEMOARC_TEST_ORGANIZER_FILE` to that file and `DEMOARC_TEST_DATABASE_URL` to the disposable database URL, then run `npm run test:browser`. The suite creates synthetic events, adjusts run timestamps, and executes retention against that database.
- Run `npm run db:retain` daily from the staging operator’s scheduler. The job expires leases, preserves counts by UTC start date, removes raw runs and their action rows after 30 days, and retains aggregate days for 90 days.

The staging checklist and recovery commands are in [08-DELIVERY.md](08-DELIVERY.md). Local evidence and remaining external gates are in [11-PROGRESS.md](11-PROGRESS.md).
