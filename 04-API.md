# HTTP contract
JSON endpoints use application/json. CSRF/origin enforcement for cookie-authenticated writes; owner checks on every mutation. UUIDs are opaque. A public response never includes account subject, event roster, or internal draft. Errors: {error:{code, message, requestId}}. No stack traces.
| Method/path | Input | Result |
|---|---|---|
| GET /api/events | none | 200 {events}; current memberships and event directory slugs |
| POST /api/events | {title} (organizer is allowlisted for pilot) | 201 event + organizer membership |
| POST /api/events/:id/invites | {} | 201 one-time invitation URL |
| POST /api/invites/redeem | {token} after sign-in | 200 event membership; 409 consumed by another user |
| POST /api/events/:id/demos | {title} | 201 draft id + draftVersion |
| GET /api/events/:id/demos | none | 200 {demos}; member-visible publications and owned drafts |
| GET /api/demos/:id/draft | none | 200 {payload,draftVersion,visibility,publicUrl}; owner only |
| PUT /api/demos/:id/draft | {expectedVersion,payload} | 200 new draftVersion or 409 stale_version |
| POST /api/demos/:id/publish | {expectedVersion} | 200 {publicUrl,revisionNumber}; identical concurrent publish returns existing revision |
| POST /api/demos/:id/unpublish | {} | 200 visibility change; owner or event organizer; idempotent |
| GET /api/events/:id/metrics | {from,to} query | 200 counts and cohort; organizer only |
| GET /d/:slug | none | page with safe public summary and simulation label; unavailable is 404 |
| POST /d/:slug/run | {requestId} | 201 {step,revisionNumber,expiresAt}; retry returns same run under same anonymous session |
| POST /d/:slug/action | {expectedStepId,actionId,requestId} | 200 {step,state}; replay scoped to token |
| GET /d/:slug/session | none | 200 {run} with the current public step or null; prepares the scoped browser cookie |
| GET /e/:slug | none | 200 event title and published simulation links |
| POST /api/events/:id/state | {state} | 200 {state}; organizer only |
| GET /api/events/:id/reports | none | 200 {reports}; organizer only, reporter identity omitted |
| POST /api/events/:id/reports | {reportId} | 200 {reviewed}; organizer only |
| POST /api/reports | {demo,reason} | 201 {received}; signed-in visitor, fixed reason category |
| POST /api/demos/:id/preview | {payload,expectedStepId?,actionId?} | 200 {step,state}; owner only, excluded from public counts |
| POST /api/demos/:id/archive | {} | 200 {visibility}; owner only, retires the slug and active runs |
A run response returns only current step, visible options, and final result when applicable. Returning no transition is a failure, not a terminal state. Cookies: Secure in staging/prod, HttpOnly, SameSite=Lax, scoped; credentials never appear in URLs except short-lived invitation claim in URL fragment or equivalent not captured by referrer/logs. 400 malformed, 401 unauthenticated, 403 only when resource is authorized to know, 404 missing/unavailable/inaccessible, 409 state conflicts, 410 expired known run, 422 invalid graph, 429 rate limited with Retry-After. Public GET does not create a run.

The player prepares its browser scope through `/d/:slug/session` before its initial start. A retry reuses the request ID inside that scope. The scoped run cookie can outlive the 30-minute server lease briefly so the API can report an expired run.
