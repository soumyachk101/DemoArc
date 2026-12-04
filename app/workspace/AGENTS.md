# app/workspace/

> L2 | Parent: ../AGENTS.md

- `client.ts` shares safe JSON receipts and pending/error state across browser screens.
- `dashboard.tsx` switches between event memberships. Organizers issue invitations, set the publishing window, read UTC counts, and review reports. Builders create or resume their own drafts. The demo list uses server-supplied visibility and edit permissions. The studio imports its CopyButton.
- `identity.tsx` provides shared sign-in, registration, sign-out, and browser-only fragment access.
- `step-panel.tsx` displays the projected step and focuses the next heading or the action that failed.
- `workspace.module.css` scopes event selection, action states, the demo collection, count filters, and private review to Dashboard. Shared identity and studio copy controls inherit the surrounding app tokens.

[PROTOCOL]: Update this header on change, then check AGENTS.md
