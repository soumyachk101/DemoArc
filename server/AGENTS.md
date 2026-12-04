# server/

> L2 | Parent: ../AGENTS.md

- `auth.ts` configures email/password and optional Google sign-in. The page session helper shares one verified identity across the masthead and route in a request.
- `db.ts` shares the node-postgres pool across routes and development reloads. Only server modules can import it.
- `runner.ts` validates the v1 schema, plain-text fields, and graph edges. Previews and published runs receive only the current step and visible actions.
- `runner.test.ts` checks the synthetic sample, rejects invalid graph edits, and checks public step projection.
- `pilot/` applies event scopes, revision and run transactions, shared limits, and private report review.

[PROTOCOL]: Update this header on change, then check AGENTS.md
