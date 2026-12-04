/**
 * [INPUT]: Uses event membership, stored drafts and revisions, the sample fixture, and the pure runner.
 * [OUTPUT]: Lists and edits drafts, publishes immutable revisions, takes down demos, and runs private previews.
 * [POS]: Owns demo visibility and locks the demo before changing any active run.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Pool, PoolClient } from "pg";
import sample from "../../fixtures/sample-scam-demo.json" with { type: "json" };
import { getDbPool } from "@/server/db";
import { advanceDemo, startDemo, validateDemo, type DemoV1, type PublicStep } from "@/server/runner";
import {
  inTransaction,
  type MembershipRole,
  notFound,
  PilotError,
  requireEventMember,
  requireOpenEvent,
  writeAudit,
} from "./domain";

type Visibility = "draft" | "published" | "unpublished" | "archived";
type DemoLocation = { publicSlug: string; visibility: Visibility };
export type DemoSummary = { id: string; title: string; editable: boolean; draftVersion: number | null;
  visibility: Visibility; publicUrl: string | null };
type Draft = { payload: DemoV1; draftVersion: number; visibility: Visibility; publicUrl: string | null };
type DemoAccess = DemoLocation & {
  eventId: string;
  role: MembershipRole;
  draftVersion: number;
  currentRevisionId: string | null;
};
type PublishReceipt = { publicUrl: string; revisionNumber: number };

const unsupportedText = /[\u0000\uD800-\uDFFF]/u;
function findUnsupportedText(value: unknown, path = ""): string | undefined {
  if (typeof value === "string" && unsupportedText.test(value)) return path;
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      const problem = findUnsupportedText(child, `${path}/${key}`);
      if (problem !== undefined) return problem;
    }
  }
}

function validatedPayload(payload: unknown): DemoV1 {
  const result = validateDemo(payload);
  if (!result.ok) {
    const { code, path, message } = result.error;
    throw new PilotError(422, code, message, path);
  }
  const problem = findUnsupportedText(result.demo);
  if (problem !== undefined) {
    throw new PilotError(422, "invalid_document", "This field contains unsupported text.", problem);
  }
  return result.demo;
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const properties = Object.keys(record).sort().map(
      (key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`,
    );
    return `{${properties.join(",")}}`;
  }
  const serialized = JSON.stringify(value);
  if (serialized === undefined) throw new TypeError("Expected JSON data.");
  return serialized;
}

function demoUrl(demo: DemoLocation): string | null {
  return demo.visibility === "published" ? `/d/${demo.publicSlug}` : null;
}

function requireDraftVersion(demo: DemoAccess, expectedVersion: number): void {
  if (demo.visibility === "archived") throw notFound();
  if (demo.draftVersion !== expectedVersion) {
    throw new PilotError(409, "stale_version", "Reload the draft before making another change.");
  }
}

async function requireDemo(
  db: Pool | PoolClient,
  subject: string,
  demoId: string,
  options: { allowOrganizer?: boolean; lock?: boolean } = {},
): Promise<DemoAccess> {
  const { rows: [demo] } = await db.query<DemoAccess>(
    `SELECT d.event_id AS "eventId", m.role, d.public_slug AS "publicSlug", d.visibility,
            d.draft_version AS "draftVersion", d.current_revision_id AS "currentRevisionId"
     FROM demos d
     JOIN memberships m ON m.event_id = d.event_id AND m.subject_id = $2
     WHERE d.id = $1 AND (d.owner_subject = $2 OR ($3::boolean AND m.role = 'organizer'))
     ${options.lock ? "FOR UPDATE OF d" : ""}`,
    [demoId, subject, options.allowOrganizer ?? false],
  );
  if (!demo) throw notFound();
  return demo;
}

export async function listDemos(subject: string, eventId: string): Promise<{ demos: DemoSummary[] }> {
  const db = getDbPool();
  await requireEventMember(db, eventId, subject);
  const { rows } = await db.query<Omit<DemoSummary, "publicUrl"> & { publicSlug: string }>(
    `SELECT d.id,
            CASE WHEN d.owner_subject = $2 THEN draft.payload ->> 'title'
                 ELSE revision.payload ->> 'title' END AS title,
            d.visibility, (d.owner_subject = $2) AS editable,
            CASE WHEN d.owner_subject = $2 THEN d.draft_version END AS "draftVersion",
            d.public_slug AS "publicSlug"
     FROM demos d
     LEFT JOIN demo_drafts draft ON draft.demo_id = d.id AND d.owner_subject = $2
     LEFT JOIN demo_revisions revision ON revision.id = d.current_revision_id AND revision.demo_id = d.id
     WHERE d.event_id = $1 AND
       (d.visibility = 'published' OR (d.owner_subject = $2 AND d.visibility <> 'archived'))
     ORDER BY d.updated_at DESC, d.id`,
    [eventId, subject],
  );
  return {
    demos: rows.map(({ id, title, editable, visibility, draftVersion, publicSlug }) => ({
      id, title, editable, visibility, draftVersion, publicUrl: demoUrl({ visibility, publicSlug }),
    })),
  };
}

export async function createDemo(subject: string, eventId: string, title: string): Promise<{
  id: string;
  draftVersion: number;
}> {
  return inTransaction(async (db) => {
    await requireEventMember(db, eventId, subject);
    const payload = validatedPayload({ ...sample, title });
    const { rows: [demo] } = await db.query<{ id: string; draftVersion: number }>(
      `INSERT INTO demos (event_id, owner_subject, public_slug)
       VALUES ($1, $2, $3)
       RETURNING id, draft_version AS "draftVersion"`,
      [eventId, subject, randomBytes(16).toString("hex")],
    );
    await db.query("INSERT INTO demo_drafts (demo_id, payload) VALUES ($1, $2)", [demo.id, payload]);
    await writeAudit(db, eventId, subject, "draft_created", demo.id);
    return demo;
  });
}

export async function readDraft(subject: string, demoId: string): Promise<Draft> {
  const { rows: [demo] } = await getDbPool().query<DemoLocation & {
    payload: DemoV1;
    draftVersion: number;
  }>(
    `SELECT draft.payload, d.draft_version AS "draftVersion", d.visibility, d.public_slug AS "publicSlug"
     FROM demos d
     JOIN memberships m ON m.event_id = d.event_id AND m.subject_id = d.owner_subject
     JOIN demo_drafts draft ON draft.demo_id = d.id
     WHERE d.id = $1 AND m.subject_id = $2`,
    [demoId, subject],
  );
  if (!demo) throw notFound();
  return {
    payload: demo.payload,
    draftVersion: demo.draftVersion,
    visibility: demo.visibility,
    publicUrl: demoUrl(demo),
  };
}

export async function saveDraft(
  subject: string,
  demoId: string,
  expectedVersion: number,
  input: unknown,
): Promise<{ draftVersion: number }> {
  return inTransaction(async (db) => {
    const demo = await requireDemo(db, subject, demoId, { lock: true });
    requireDraftVersion(demo, expectedVersion);
    const payload = validatedPayload(input);
    const updated = await db.query(
      "UPDATE demo_drafts SET payload = $2, updated_at = now() WHERE demo_id = $1",
      [demoId, payload],
    );
    if (!updated.rowCount) throw notFound();
    const { rows: [version] } = await db.query<{ draftVersion: number }>(
      `UPDATE demos SET draft_version = draft_version + 1, updated_at = now()
       WHERE id = $1 RETURNING draft_version AS "draftVersion"`,
      [demoId],
    );
    await writeAudit(db, demo.eventId, subject, "draft_updated", demoId);
    return version;
  });
}

export async function publishDemo(
  subject: string,
  demoId: string,
  expectedVersion: number,
): Promise<PublishReceipt> {
  return inTransaction(async (db) => {
    const demo = await requireDemo(db, subject, demoId, { lock: true });
    requireDraftVersion(demo, expectedVersion);

    const { rows: [draft] } = await db.query<{ payload: unknown }>(
      "SELECT payload FROM demo_drafts WHERE demo_id = $1",
      [demoId],
    );
    if (!draft) throw notFound();
    const payload = validatedPayload(draft.payload);
    const json = canonicalJson(payload);
    const digest = createHash("sha256").update(json, "utf8").digest();
    const publicUrl = `/d/${demo.publicSlug}`;

    if (demo.visibility === "published") {
      const { rows: [existing] } = await db.query<{ revisionNumber: number }>(
        `SELECT revision_number AS "revisionNumber" FROM demo_revisions
         WHERE id = $1 AND demo_id = $2 AND payload_sha256 = $3`,
        [demo.currentRevisionId, demoId, digest],
      );
      if (existing) return { publicUrl, revisionNumber: existing.revisionNumber };
    }

    const event = await requireEventMember(db, demo.eventId, subject, { lock: true });
    requireOpenEvent(event.state);
    const { rows: [revision] } = await db.query<{ id: string; revisionNumber: number }>(
      `INSERT INTO demo_revisions (demo_id, revision_number, schema_version, payload, payload_sha256)
       SELECT $1, COALESCE(MAX(revision_number), 0) + 1, $2, $3, $4
       FROM demo_revisions WHERE demo_id = $1
       RETURNING id, revision_number AS "revisionNumber"`,
      [demoId, payload.version, json, digest],
    );
    await db.query(
      "UPDATE demos SET current_revision_id = $2, visibility = 'published', updated_at = now() WHERE id = $1",
      [demoId, revision.id],
    );
    await writeAudit(db, demo.eventId, subject, "demo_published", demoId);
    return { publicUrl, revisionNumber: revision.revisionNumber };
  });
}

export async function unpublishDemo(subject: string, demoId: string): Promise<{ visibility: Visibility }> {
  return inTransaction(async (db) => {
    const demo = await requireDemo(db, subject, demoId, { allowOrganizer: true, lock: true });
    if (demo.visibility !== "published") return { visibility: demo.visibility };
    if (demo.role === "builder") {
      const event = await requireEventMember(db, demo.eventId, subject, { lock: true });
      requireOpenEvent(event.state);
    }

    await db.query("UPDATE demos SET visibility = 'unpublished', updated_at = now() WHERE id = $1", [demoId]);
    await db.query("UPDATE runs SET state = 'invalidated' WHERE demo_id = $1 AND state = 'active'", [demoId]);
    await writeAudit(db, demo.eventId, subject, "demo_unpublished", demoId);
    return { visibility: "unpublished" };
  });
}

export async function archiveDemo(subject: string, demoId: string): Promise<{ visibility: Visibility }> {
  return inTransaction(async (db) => {
    const demo = await requireDemo(db, subject, demoId, { lock: true });
    if (demo.visibility === "archived") return { visibility: "archived" };
    if (demo.visibility === "published" && demo.role === "builder") {
      const event = await requireEventMember(db, demo.eventId, subject, { lock: true });
      requireOpenEvent(event.state);
    }
    await db.query("UPDATE demos SET visibility = 'archived', updated_at = now() WHERE id = $1", [demoId]);
    await db.query("UPDATE runs SET state = 'invalidated' WHERE demo_id = $1 AND state = 'active'", [demoId]);
    await writeAudit(db, demo.eventId, subject, "demo_archived", demoId);
    return { visibility: "archived" };
  });
}

export async function previewDemo(
  subject: string,
  demoId: string,
  { payload, expectedStepId, actionId }: Record<string, unknown>,
): Promise<{ step: PublicStep; state: "active" | "completed" }> {
  await requireDemo(getDbPool(), subject, demoId);
  const demo = validatedPayload(payload);
  const result = expectedStepId === undefined && actionId === undefined
    ? startDemo(demo)
    : advanceDemo(demo, previewId(expectedStepId, "expectedStepId"), previewId(actionId, "actionId"));
  if (!result.ok) throw new PilotError(409, result.error.code, result.error.message);
  return { step: result.step, state: result.state };
}

function previewId(value: unknown, name: "expectedStepId" | "actionId"): string {
  if (typeof value !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(value)) {
    throw new PilotError(400, "invalid_request", "Provide a step ID and an action ID to advance.", `/${name}`);
  }
  return value;
}
