# app/api/events/

> L2 | Parent: ../../AGENTS.md

- `route.ts` lists events for the session subject and creates an open event for an allowlisted organizer.
- `[id]/invites/route.ts` issues an invitation URL with the claim in its fragment.
- `[id]/demos/route.ts` lists visible demos and starts a draft from the sample fixture.
- `[id]/metrics/route.ts` reads public run counts for an organizer and UTC date range.
- `[id]/state/route.ts` opens or closes the organizer’s event and ends outstanding invitations on closure.
- `[id]/reports/route.ts` lists and acknowledges private demo reports for the organizer.

[PROTOCOL]: Update this header on change, then check AGENTS.md
