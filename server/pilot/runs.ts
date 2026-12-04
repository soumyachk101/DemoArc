/**
 * [INPUT]: Uses published revisions, scoped run cookies, and the pure demo runner.
 * [OUTPUT]: Reads public metadata and starts, resumes, or advances a pinned run.
 * [POS]: Locks the demo before the run so publication and takedown agree with play.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { createHmac } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { getDbPool } from "@/server/db";
import { advanceDemo, getPublicStep, startDemo, validateDemo, type PublicStep } from "@/server/runner";
import { inTransaction, PilotError } from "./domain";
import { hashToken } from "./limits";

export const publicSlugPattern = /^[0-9a-f]{32}$/;
export const anonymousTokenPattern = /^[A-Za-z0-9_-]{43}$/;

type PublishedDemo = { id: string; currentRevisionId: string };
type RunState = "active" | "completed" | "invalidated" | "expired";
type Run = { id: string; revisionId: string; stepId: string; state: RunState; expiresAt: Date; expired: boolean };
type Revision = { revisionNumber: number; payload: unknown };
type PlayState = { step: PublicStep; state: "active" | "completed" };
type RunStateReceipt = PlayState & { revisionNumber: number; expiresAt: string };

function unavailable(): PilotError {
  return new PilotError(404, "demo_unavailable", "This demo isn’t available.");
}

function expired(): PilotError {
  return new PilotError(410, "run_expired", "This run expired. Start again to replay.");
}

export async function isPublishedSlug(slug: string): Promise<boolean> {
  if (!publicSlugPattern.test(slug)) return false;
  const found = await getDbPool().query(
    "SELECT 1 FROM demos WHERE public_slug = $1 AND visibility = 'published'", [slug],
  );
  return found.rowCount !== 0;
}

async function findPublished(db: Pool | PoolClient, slug: string, lock = false): Promise<PublishedDemo> {
  if (!publicSlugPattern.test(slug)) throw unavailable();
  const { rows: [demo] } = await db.query<PublishedDemo>(
    `SELECT id, current_revision_id AS "currentRevisionId"
     FROM demos WHERE public_slug = $1 AND visibility = 'published'
     ${lock ? "FOR SHARE" : ""}`,
    [slug],
  );
  if (!demo) throw unavailable();
  return demo;
}

async function readRevision(db: Pool | PoolClient, demoId: string, revisionId: string) {
  const { rows: [revision] } = await db.query<Revision>(
    `SELECT revision_number AS "revisionNumber", payload
     FROM demo_revisions WHERE demo_id = $1 AND id = $2`,
    [demoId, revisionId],
  );
  const validated = validateDemo(revision?.payload);
  if (!validated.ok) throw unavailable();
  return { demo: validated.demo, revisionNumber: revision.revisionNumber };
}

export async function publicSummary(slug: string) {
  if (!publicSlugPattern.test(slug)) return null;
  const db = getDbPool();
  const { rows: [revision] } = await db.query<{ payload: unknown }>(
    `SELECT revision.payload FROM demos d
     JOIN demo_revisions revision ON revision.demo_id = d.id AND revision.id = d.current_revision_id
     WHERE d.public_slug = $1 AND d.visibility = 'published'`,
    [slug],
  );
  const checked = validateDemo(revision?.payload);
  if (!checked.ok) return null;
  const { demo } = checked;
  const first = getPublicStep(demo, demo.start);
  return first ? { title: demo.title, disclosure: demo.disclosure, task: first.body } : null;
}

const runColumns = `id, revision_id AS "revisionId", current_step_id AS "stepId", state,
                    expires_at AS "expiresAt"`;

function assertLease(run: Run): void {
  if (run.state === "invalidated") throw unavailable();
  if (run.state === "expired" || run.expired) throw expired();
}

async function lookupRun(
  db: PoolClient,
  demoId: string,
  token: string | undefined,
  forUpdate: boolean,
  start?: { browserHash: Buffer; requestId: string },
) {
  if (!token || !anonymousTokenPattern.test(token)) return null;
  const { rows: [run] } = await db.query<Run>(
    `WITH matched AS MATERIALIZED (
       SELECT ${runColumns} FROM runs WHERE demo_id = $1 AND token_hash = $2
       ${start ? "AND browser_token_hash = $3 AND start_request_id = $4" : ""}
       ${forUpdate ? "FOR UPDATE" : ""}
     )
     SELECT *, "expiresAt" <= clock_timestamp() AS expired FROM matched`,
    [demoId, hashToken(token), ...(start ? [start.browserHash, start.requestId] : [])],
  );
  return run ?? null;
}

export async function resumeRun(slug: string, token: string | undefined): Promise<RunStateReceipt | null> {
  return inTransaction(async (db) => {
    const published = await findPublished(db, slug, true);
    const run = await lookupRun(db, published.id, token, false);
    if (!run || run.state === "invalidated") return null;
    assertLease(run);
    const { demo, revisionNumber } = await readRevision(db, published.id, run.revisionId);
    const step = getPublicStep(demo, run.stepId);
    if (!step) throw unavailable();
    return { step, state: step.kind === "outcome" ? "completed" : "active",
      revisionNumber, expiresAt: run.expiresAt.toISOString() };
  });
}

export async function beginRun(slug: string, browserToken: string, requestId: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Missing valid application secret.");
  const token = createHmac("sha256", secret).update(`run:${slug}:${browserToken}:${requestId}`).digest("base64url");
  const browserHash = hashToken(browserToken);

  return inTransaction(async (db) => {
    const published = await findPublished(db, slug, true);
    const initial = await readRevision(db, published.id, published.currentRevisionId);
    const { rows: [created] } = await db.query<Run>(
      `INSERT INTO runs (demo_id, revision_id, token_hash, current_step_id, expires_at,
                         browser_token_hash, start_request_id)
       VALUES ($1, $2, $3, $4, clock_timestamp() + INTERVAL '30 minutes', $5, $6)
       ON CONFLICT DO NOTHING
       RETURNING ${runColumns}, false AS expired`,
      [published.id, published.currentRevisionId, hashToken(token), initial.demo.start, browserHash, requestId],
    );
    const run = created ?? await lookupRun(db, published.id, token, false, { browserHash, requestId });
    if (!run) throw new PilotError(409, "start_conflict", "That start request could not be recovered. Start again.");
    assertLease(run);
    const { demo, revisionNumber } = run.revisionId === published.currentRevisionId
      ? initial
      : await readRevision(db, published.id, run.revisionId);
    const result = startDemo(demo);
    if (!result.ok) throw unavailable();
    return { token, receipt: { step: result.step, state: result.state,
      revisionNumber, expiresAt: run.expiresAt.toISOString() } };
  });
}

export async function playAction(
  slug: string,
  token: string | undefined,
  requestId: string,
  expectedStepId: string,
  actionId: string,
): Promise<PlayState> {
  const fingerprint = hashToken(JSON.stringify([expectedStepId, actionId]));
  return inTransaction(async (db) => {
    const published = await findPublished(db, slug, true);
    const run = await lookupRun(db, published.id, token, true);
    if (!run) throw new PilotError(409, "run_required", "Start a run to continue.");
    assertLease(run);
    const { rows: [existing] } = await db.query<{ fingerprint: Buffer; receipt: PlayState }>(
      `SELECT action_fingerprint AS fingerprint, resulting_receipt AS receipt
       FROM run_actions WHERE run_id = $1 AND request_key = $2`,
      [run.id, requestId],
    );
    if (existing) {
      if (existing.fingerprint.equals(fingerprint)) return existing.receipt;
      throw new PilotError(409, "request_conflict", "That request was already used for a different action.");
    }
    if (run.stepId !== expectedStepId) {
      throw new PilotError(409, "stale_step", "This run has advanced. Reload to continue.");
    }
    const { demo } = await readRevision(db, published.id, run.revisionId);
    const next = advanceDemo(demo, run.stepId, actionId);
    if (!next.ok) throw new PilotError(409, next.error.code, next.error.message);

    const receipt = { step: next.step, state: next.state };
    const updated = await db.query(
      `UPDATE runs SET current_step_id = $2, state = $3,
         completed_at = CASE WHEN $3 = 'completed' THEN clock_timestamp() ELSE NULL END
       WHERE id = $1 AND expires_at > clock_timestamp()`,
      [run.id, next.step.id, next.state],
    );
    if (!updated.rowCount) throw expired();
    await db.query(
      `INSERT INTO run_actions (run_id, request_key, action_fingerprint, resulting_receipt)
       VALUES ($1, $2, $3, $4)`,
      [run.id, requestId, fingerprint, receipt],
    );
    return receipt;
  });
}
