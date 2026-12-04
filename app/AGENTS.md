# app/

> L2 | Parent: ../AGENTS.md

- `layout.tsx` reads the page session for the masthead. `globals.css` provides the document canvas and focus styles.
- `site-navigation.tsx` renders the desktop links and mobile menu. Its section links preserve playback on the current landing page. `site-navigation.module.css` styles the masthead.
- `page.tsx` renders the landing page for visitors and signed-in preview, and resolves event membership for the default signed-in dashboard.
- `dashboard-shell.module.css` styles the signed-in canvas, workspace heading and account actions above the event controls.
- `landing/` introduces the product, projects the synthetic sample through the runner, and explains the publishing workflow.
- `sign-in/` renders the shared account screen with email and configured Google sign-in. `sign-up/` selects registration mode.
- `workspace/` provides browser request state, identity forms, organizer controls, and the shared step panel.
- `studio/[id]/` edits the owner’s draft, previews it privately, and publishes immutable revisions.
- `invite/` redeems the invitation fragment after authentication.
- `report/` submits a private report from a published demo.
- `d/[slug]/` exposes public metadata and anonymous play through route-scoped cookies.
- `e/[slug]/page.tsx` lists published simulations for an unlisted event.
- `api/auth/[...all]/route.ts` mounts the identity adapter under `/api/auth` on first request.
- `api/events/`, `api/invites/`, and `api/demos/` expose the authenticated pilot operations.
- `api/reports/route.ts` accepts authenticated reports and routes them to an event’s private review queue.
- `health/live/route.ts` reports process liveness independently of PostgreSQL.
- `health/ready/route.ts` checks PostgreSQL through the application's connection pool and redacts failures.

[PROTOCOL]: Update this header on change, then check AGENTS.md
