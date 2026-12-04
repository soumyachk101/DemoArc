# QA and release gates
Run lint, typecheck, unit, integration, browser and migration checks. Pin exact commands in README after scaffolding and record real exit codes in 11-PROGRESS.md. Do not claim any app tests ran from this documentation archive.
| ID | Layer | Pass condition |
|---|---|---|
| Q01 | Unit | Both fixture branches resolve to different terminal outcomes; unknown action and terminal mutation rejected |
| Q02 | Unit | Reject cycle, missing edge, unreachable node, duplicate IDs, oversized and unsupported payload |
| Q03 | Integration | Separate owner/builder/organizer scopes, one-use invites, private records never disclosed |
| Q04 | Integration | Two editors cannot overwrite same draft version; republish preserves active run revision |
| Q05 | Integration | Duplicate action request identical receipt; different payload using same key rejected |
| Q06 | Integration | Unpublish immediately strips public metadata, prevents starts and active actions |
| Q07 | Integration | Expired and stale runs return explicit safe errors; retention prunes expired rows |
| Q08 | Browser | Invite → editor → publish → incognito run → outcome → aggregate increases once; in preview counts are unchanged |
| Q09 | Browser | Mobile width, keyboard-only, focus restore, pending/failed state, unavailable link |
| Q10 | Ops | Fresh migration and upgrade path work on disposable DB; rollback of app deployment preserves draft compatibility |
| Q11 | Ops | Limits, error sampling, redaction and takedown confirmed on staging |
Manual acceptance: try the link on a second device/signed-out browser and confirm both branches. Measure demo completion time and server health under a modest 20-viewer pilot smoke; don't claim broad scale. Always document fixture evidence separately from pilot observations.
