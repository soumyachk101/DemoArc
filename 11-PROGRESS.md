# Progress ledger
Status: P0–P3 accepted locally. P4–P5 local implementation and evidence are complete. Staging, second-device verification, and the real pilot remain external.
Baseline commit: `57b59e7` on `main`. The tracked tree contained only `README.md`. No staged or unstaged tracked diff was present at inventory. The numbered pack, root instructions, contract, sample, skills, and skills lock were untracked and are in-flight work.

The initial inventory found Node `22.22.3`, npm `10.9.8`, and local PostgreSQL executables. The pack, schema, and sample initially had no app, migration, or boot evidence.
| Phase | Status | Evidence (commands, exit codes, browser steps) | Next action / blocker |
|---|---|---|---|
| P0 | Accepted locally | `npm ci`, `npm run lint`, `npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build` exited 0. The production build booted locally against disposable PostgreSQL 14.24. Both SQL migrations applied, the rerun reported `Schema is current.`, and history contained two rows. Authentication and outage checks passed below. | Complete P1 Runner (Q01–Q02). |
| P1 | Accepted locally | `npm run test:unit` passed 11/11 Q01–Q02 cases. Lint, typecheck, and production build exited 0. The two synthetic sample choices reached `needs-review` and `ready-to-review`. | Proceed to P2. |
| P2 | Accepted locally | Q03 and Q08 passed in Chromium against disposable PostgreSQL. The test used separate organizer, builder, unrelated user, and 360 px signed-out contexts. The preview left both aggregates at zero. The public run increased starts and completions to one each. | Verify version races, lease expiry, retries, retention, and viewer recovery in P3. |
| P3 | Accepted locally | Q04–Q07 and Q09 passed against the production build and disposable PostgreSQL. The suite checked version races, pinned revisions, replay, revocation, expiry, aggregate retention, keyboard focus, and network failure recovery at 360 px. | Carry the same cases into staging acceptance. |
| P4 | Implemented locally, external acceptance pending | Local Q10 fresh migrate, populated schema upgrade, rerun, and backup restoration passed. Q11 checks passed locally for TLS cookies, CSP, rate limiting, redaction, private reports, and takedown. Twenty synthetic viewers completed both branches. | Obtain an authorized TLS staging target with separate PostgreSQL and a previous compatible release. Run staging Q10 rollback, Q11, and the second-device signed-out check from 08-DELIVERY.md. |
| P5 | Brief and evidence ready, launch decision pending | Local commands and test evidence are in this ledger and README.md. The participant exercise and decision thresholds are in 09-PILOT.md. | Obtain real opt-in participants, a domain, and authorization to publish. Record observed results before making a launch decision. |

## P0 handoff

- `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.mjs`, `.gitignore`, and `.env.example` establish the pinned toolchain, local configuration, and package commands. The foundation uses Next.js App Router, node-postgres, and Better Auth with local credentials.
- `db/migrate.ts`, `db/migrations/001_identity.sql`, and `db/migrations/002_domain.sql` establish the private identity tables and the domain schema. Migration history records SHA-256 checksums. Pending SQL and history commit in one transaction under an advisory lock.
- `server/db.ts`, `server/auth.ts`, `app/api/auth/[...all]/route.ts`, `app/health/live/route.ts`, and `app/health/ready/route.ts` connect the run-time entry points. Health and auth share the application pool. The builder and public simulation routes are later gates.
- `README.md` gives disposable database and server commands. `AGENTS.md`, `app/AGENTS.md`, `db/AGENTS.md`, `server/AGENTS.md`, and the new source headers map the boundaries. This ledger records the gate state.

Acceptance evidence

1. Fresh PostgreSQL migration and immediate rerun exited 0. `psql "$DATABASE_URL" -Atqc 'SELECT count(*) FROM schema_migrations'` returned `2`.
2. `npm run start -- --hostname 127.0.0.1` reported ready. A local HTTP smoke check returned 200 from both health endpoints. After stopping PostgreSQL, liveness stayed 200 and readiness returned 503 with `{"status":"unavailable"}`. Both outage responses had `Cache-Control: no-store`.
3. Synthetic sign-up, sign-out, and sign-in returned 200. Get-session matched the signed-in and signed-out states. The session cookie was HttpOnly and SameSite=Lax over local HTTP. Cross-origin sign-out returned 403 and preserved the session. The HTTP assertions exited 0.
4. `npm run lint`, `npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build` exited 0. Next.js added its `allowJs` default to `tsconfig.json` during type generation. The local app and disposable PostgreSQL server were stopped after the smoke checks.

## P1 runner evidence

- `server/runner.ts` compiles the checked-in version 1 schema with Ajv 8.20.0 and checks the byte limit, plain-text fields, and graph. It returns one error with a code and JSON Pointer. `startDemo`, `getPublicStep`, and `advanceDemo` project the current step and action labels without exposing graph edges.
- `server/runner.test.ts` covers both outcome branches, unknown and terminal actions, cycles, missing and unreachable steps, duplicate step and option IDs, unsupported payloads, UTF-8 size, plain text, and converging paths. `npm run test:unit`, `npm run lint`, `npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build` exited 0.

## P2 vertical slice evidence

- `server/pilot/` and `app/api/` connect role-scoped event, invite, draft, preview, publish, takedown, and metric services. The workspace, studio, and player call these routes. Only the viewer’s current step leaves the public runner.
- `npm run test:browser` exited 0 with 1 Chromium test. It also verified one-use invitations, private draft isolation, organizer read restrictions, markup rejection at the edited field, and keyboard focus on the player’s next step.
- A concurrent diagnostic rerun received the shared Better Auth sign-up limit. The completed browser run used synthetic accounts on the disposable database. Run the suite sequentially with a fresh database for repeatable identity tests.

## P3 reliability evidence

- `server/pilot/runs.ts` pins releases, scopes retries to the browser or run token, and locks the demo before a write to the run. Unpublish and archive revoke active runs. The player restores progress after reload and recovers from a dropped response.
- One production test exposed an intermittent 500 when concurrent starts collided on the run token uniqueness constraint. Start now accepts either uniqueness conflict and reads the existing receipt only when the demo, hashed token, browser scope, and request key match. The production suite passed with six simultaneous retries. A separate 48-request check produced exactly eight new runs and 40 matching replay receipts.
- `npm run db:retain` expired the known lease, deleted an old run and its action, preserved its daily count, and purged zero runs on rerun. The organizer count included the retained cohort.

## P4–P5 local evidence and handoff

- `npm ci`, `npm run lint`, `npm run typecheck`, and `NEXT_TELEMETRY_DISABLED=1 npm run build` exited 0. The final `npm run test:unit` passed 11 tests and the production `npm run test:browser` passed both tests. The final simulated smoke completed 20 independent HTTP viewer flows in 72 ms locally, with ten completions per branch. This timing is synthetic.
- The installed Next.js import, accessibility, and React lint plugins require ESLint 9 in their peer ranges. The pinned lint stack passes with npm’s ESLint 9 deprecation notice.
- On disposable PostgreSQL 14.24, a fresh database applied 001–004 and the rerun applied nothing. Another database started with a synthetic draft under 001–002, upgraded through 003–004, and preserved the draft through a `pg_dump` and `pg_restore` into a third disposable database.
- A production build running through loopback TLS issued Secure, HttpOnly session and route-scoped run cookies. The browser submitted a private report and the suite verified organizer-only review and takedown of the specific demo from the report queue. The suite also verified noindex, restrictive CSP, closing and reopening the publication window, 429 with Retry-After, and archive removal from the directory. Chromium visual checks covered the player at 360 and 1280 px.
- Final health checks returned 200 while PostgreSQL was available. After stopping the disposable database, liveness stayed 200 and readiness returned redacted HTTP 503. The disposable app servers and database are stopped.
- The next external step is to run the staging acceptance checklist in 08-DELIVERY.md on an authorized HTTPS deployment with isolated PostgreSQL and a second device. The local checkout has no prior deployed artifact, real staging evidence, or participant outcomes.

## Staging discovery

- Checked the local configuration and the DemoArc GitHub repository. The remote has only the README baseline at `57b59e7`. It has no configured deployment environment, release artifact, or release workflow. The four expected runtime keys are listed in `.env.example`. No authorized staging target or database access was confirmed.
- First external action: identify the approved HTTPS staging project and URL, and confirm deployment access and isolated PostgreSQL configuration through the runtime secret store. Follow the staging checklist in `08-DELIVERY.md` and record the first deployed artifact by immutable version or digest. Retain it as the baseline for a later compatible staging deployment, then exercise rollback and reopen the synthetic draft.
- After the first staging deployment, verify both branches on a second physical device with a signed-out browser. Pilot acceptance requires opt-in participants and publication authorization.

## Public landing and UI refresh

- The first home-page refresh paired a judging introduction with the playable scam-report fixture. Guests can sign in or register. Signed-in visitors can open `/?view=landing` from their workspace and return.
- The organizer workspace, builder studio, directory, invitation, report form and published viewer share responsive controls. Integration corrected hover contrast and restored focus to the retry button after an interrupted replay.
- Chromium exercised both landing outcomes, replay, current-step focus, sign-in and registration switching at 320, 360, 768 and 1440 px. All four widths fit without horizontal scrolling. Reduced-motion playback suppressed the transition. The sample made no write requests and set no cookies. Evidence choices had 11.96:1 text contrast on hover. The start button fit in the first 360 × 760 and 1440 × 900 viewports.
- Lint, typecheck and the production build exited 0. All 11 runner tests and both Playwright acceptance tests passed. The latter used the production build and an isolated local PostgreSQL database, including signed-in navigation, invitation, publication and mobile play. The next release gate is the authorized staging exercise in `08-DELIVERY.md`.

## DrishtiNet-inspired landing revision

- Compared the live reference and local landing page in Chromium at 360 × 760 and 1440 × 900. The centered actions lead into the playable sample. A horizontal rule introduces the builder section. The sample previews both choices and pairs the selected evidence with its outcome. The desktop disclosure now sits immediately below the sample title.
- Tested 320, 360, 768, 1024, 1280 and 1440 px widths. Both keyboard paths, heading focus, the outcome’s selected evidence, replay reset, account-form switching and reduced motion passed at each size. The page fit horizontally. The start control fit in the initial 360 × 760 viewport and all tested desktop viewports.
- Lint, typecheck and the production build exited 0. Both Playwright acceptance tests passed on the production build against disposable PostgreSQL. The pilot regression checks the preview options, the selected label on both outcomes, and its removal on replay. The next release gate is the authorized staging exercise in `08-DELIVERY.md`.

## Landing, account entry and workspace

- The shared masthead links to the judging topic, sample, publishing workflow and account routes. The landing page uses original branching artwork above the hero, one playable sample, a four-step pipeline and a footer. The dashboard separates invitation and publishing controls, editable drafts, public runs and private reports according to the member’s role.
- The masthead and its page share one verified session per server render. Embedded invitation and report sign-ins refresh the masthead while preserving the fragment. The local development database was restarted on its existing private socket. The readiness probe then returned HTTP 200.
- Dedicated `/sign-in` and `/sign-up` pages support email and optional Google OAuth. The configured Google button starts the provider flow. When the credentials are absent, the form offers email immediately and explains provider availability below it.
- Lint, typecheck and the production build exited 0. All 11 runner tests and both Playwright acceptance tests passed. Dedicated email sign-up, sign-in, signed-in redirection, invitation redemption, publishing and signed-out playback ran against disposable PostgreSQL. The pilot test now enters accounts from the shared navigation and matches the precise outcome heading.
- Chromium checked the public landing and both account pages at 320, 360, 768, 1024 and 1440 px, and the organizer dashboard at 320, 360 and 1440 px. Mobile menu activation, Escape focus restoration, footer links and the four pipeline stages passed. No tested screen overflowed horizontally.
- With a synthetic OAuth client in an isolated local process, both account pages generated the Google authorization URL with the intended callback. Simulated consent cancellation returned to the originating account page with email available. The local runtime lacks the real provider pair. To verify successful Google identity and session creation, configure the Web client and its callback per README.md and complete a real consent round trip. Staging acceptance remains separate.

## Playable hero and framed navigation

- The opening spread pairs the product introduction and a single playable fixture. The topic section compares the two projected choices with their outcomes. The four publishing steps identify the organizer, builder and judge.
- Section links use native fragments when the landing page is already open. Moving between the player and comparison now preserves the selected evidence, including on the signed-out preview at `/?view=landing`. The footer uses its own landing stylesheet. Hero and comparison headings have more space between letters.
- Chromium at 320, 360, 768 and 1440 px exercised both keyboard paths, outcome labels, comparison, replay and focus. At mobile widths Escape restored focus to Menu. Section navigation kept the chosen outcome, with no write requests or cookies. The opening viewport included the start control at 360 × 760 and 1440 × 900.
- Lint, typecheck and the production build exited 0. Both Playwright tests passed against the production build on disposable PostgreSQL.

## Organizer and builder dashboard

- The signed-in dashboard uses one workspace heading. Organizers can switch events, issue invitations, close or reopen publishing, filter UTC counts and review private reports. Builders can start or resume a draft while publishing is closed.
- Integration extended the ivory canvas to the full viewport on short pages and registered the shell stylesheet in the app map. The pilot test now waits for confirmed closure, checks builder permissions and saves a draft before the organizer reopens publishing.
- Lint, typecheck and the production build exited 0. All 11 unit tests and both Playwright acceptance tests passed. The browser suite used disposable PostgreSQL.
- Chromium checked both roles at 320, 360, 768 and 1440 px with a long draft title. No page overflowed horizontally. Separate browser interactions covered keyboard event switching, copying an invitation, metrics failure and retry, report takedown, review and sign-out.
- Next external action remains the authorized staging exercise in `08-DELIVERY.md`.

At interruption: record latest commit, dirty/new paths, last successful gate, failing output summary, pending external approvals, and exact next command. Never add tokens, personal records or customer evidence.
