# app/d/

> L2 | Parent: ../AGENTS.md

- `[slug]/page.tsx` resolves the published summary with no run creation.
- `[slug]/not-found.tsx` presents a uniform public unavailable message.
- `[slug]/player.tsx` restores, advances, and restarts a run using idempotent requests.
- `[slug]/transport.ts` validates the origin and slug, applies rate budgets, and manages HttpOnly cookies.
- `[slug]/run/route.ts` starts or retries a leased run pinned to a revision.
- `[slug]/action/route.ts` advances the current step or retrieves the existing receipt.
- `[slug]/session/route.ts` restores the current step and prepares the browser cookie without a start.

[PROTOCOL]: Update this header on change, then check AGENTS.md
