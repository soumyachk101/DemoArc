# Security and privacy requirements
Assets: invite authority, private drafts, public immutable revisions, anonymous run integrity, organizer aggregates. Actors: anonymous viewer, invited builder, organizer, service operator. Treat input as data, not instructions or executable content.
| Risk | Control and verification |
|---|---|
| Read or alter another demo | Server scopes by owner and membership; integration tests with unrelated actors |
| Invite leakage or replay | High entropy, hashed at rest, expiry, one-time redemption, rate limit, no invitation URL in logs |
| Script injection or unsafe media | Render plain text only, static trusted icons, restrictive CSP; no remote embed, custom HTML, or uploads |
| Forced cross-origin mutation | Standard framework CSRF guard or explicit same-origin check and secure session cookies |
| Tracker, credential or private data leak | Synthetic fixtures only; no raw input collecting; never log tokens; visibility disclosure and easy takedown |
| Abuse or excessive load | Per-scope rate limits, payload caps, short leases, endpoint and dependency monitoring |
| False proof of real app execution | Persistent simulation badge, no project-verification language, distinguish source links from runner |
Public links are unlisted, not access-controlled secrets. Noindex is not access control. Organizer can take down demos and disable event creation. No promotion to live execution without separate trust model. Surface a private report route for takedowns; pilot operators act manually. Release review must verify access boundaries, data retention and restoration using test data without developing exploit code.
