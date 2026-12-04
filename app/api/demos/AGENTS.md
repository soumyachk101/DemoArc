# app/api/demos/

> L2 | Parent: ../../AGENTS.md

- `[id]/draft/route.ts` reads the owner's draft and submits a versioned edit.
- `[id]/publish/route.ts` publishes the owner's stored draft at the expected version.
- `[id]/unpublish/route.ts` requests takedown as the owner or event organizer.
- `[id]/archive/route.ts` retires the owner’s stable link without allowing republication.
- `[id]/preview/route.ts` plays a step from the owner's submitted preview payload without recording a run.

[PROTOCOL]: Update this header on change, then check AGENTS.md
