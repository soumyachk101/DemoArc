# Master prompt for Codex
Copy the block below into Codex from the project root with the extracted pack available. The initial task is implementation, not public deployment.

~~~text
Implement the playable hackathon demo MVP in this repository. Read AGENTS.md, README.md, docs 01–11, contracts/demo-v1.schema.json and fixtures/sample-scam-demo.json in order. Resolve conflicts in favor of explicit safety boundaries and record decisions; ask only when scope or an external approval changes.

Record repository status, toolchain and first next action in 11-PROGRESS.md. Set up one TypeScript web app, PostgreSQL, server-owned auth, versioned DB migrations and a deterministic demo runner. Follow phases P0–P5 in 08-DELIVERY.md. Make the first vertical slice work: invite → draft → preview → publish → anonymous sample run → outcome → organizer sees an aggregate. Test it through the public browser route, not just an internal component. Then fill in republish, revocation, retention and event tools. The sample runs without external APIs.

Do not run builder-provided JavaScript or fetch project URLs server-side. A fixture-backed demo is explicitly labeled interactive simulation. Never imply it executes the source app. No credentials, arbitrary uploads, container hosting, payments, public talent rankings, or production deploy. Preserve user changes. Use disposable database/test data; never mutate production.

For each phase, work through reversible blockers, run tests, and commit only if authorized. If blocked on outside credentials or infrastructure, finish independent work, use local equivalents where appropriate, label the blocked gate, and document the exact next action. Do not stop after returning a plan. At the end, include the tested launch commands, evidence, open blockers, and what's not built. Mark the feature done only after all relevant acceptance gates pass.
~~~

## Resume prompt
~~~text
Resume the playable-demo MVP without restarting. Read AGENTS.md and 11-PROGRESS.md, inspect current Git status and diffs, match work to 08-DELIVERY.md, then execute the first incomplete unblocked gate. Re-run a narrow test if evidence is stale. Keep existing edits; do not reset or duplicate scaffolding. Record changed files, exact test results, and the next one-step checkpoint before stopping.
~~~
