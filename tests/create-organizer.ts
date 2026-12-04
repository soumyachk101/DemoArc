/**
 * [INPUT]: Uses the local test origin and an unused path for disposable credentials.
 * [OUTPUT]: Creates a synthetic identity and saves its credentials and subject in a private file.
 * [POS]: Bootstraps the organizer allowlist for local acceptance tests.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";

const path = process.argv[2];
if (!path) throw new Error("Pass a new path for the disposable organizer credential file.");
const origin = new URL(process.env.DEMOARC_TEST_ORIGIN ?? "http://127.0.0.1:3312");
if (origin.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)) {
  throw new Error("Use a loopback app origin for synthetic test accounts.");
}

const account = { name: "Synthetic organizer", email: `${randomUUID()}@example.test`, password: randomUUID() };
const response = await fetch(new URL("/api/auth/sign-up/email", origin), {
  method: "POST", headers: { "Content-Type": "application/json", Origin: origin.origin }, body: JSON.stringify(account),
});
if (!response.ok) throw new Error(`Synthetic account creation returned HTTP ${response.status}.`);
const result = await response.json();
if (typeof result.user?.id !== "string") throw new Error("The identity adapter did not return a subject.");
await writeFile(path, JSON.stringify({ email: account.email, password: account.password, subject: result.user.id }),
  { mode: 0o600, flag: "wx" });
console.info("Created a disposable organizer identity.");
