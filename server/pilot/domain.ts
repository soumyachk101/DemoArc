/**
 * [INPUT]: Uses the shared PostgreSQL pool and pilot membership and audit tables.
 * [OUTPUT]: Provides typed pilot errors, scoped membership reads, transactions, and audit inserts.
 * [POS]: Shares persistence rules across the event and demo services.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import type { Pool, PoolClient } from "pg";
import { getDbPool } from "@/server/db";

export type MembershipRole = "organizer" | "builder";
type EventState = "draft" | "open" | "closed";
export type EventSummary = { id: string; title: string; slug: string; role: MembershipRole; state: EventState };

type AuditType =
  | "event_created"
  | "event_opened"
  | "event_closed"
  | "invite_created"
  | "invite_redeemed"
  | "draft_created"
  | "draft_updated"
  | "demo_published"
  | "demo_unpublished"
  | "demo_archived";

export class PilotError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly path?: string,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

export function notFound(): PilotError {
  return new PilotError(404, "not_found", "The requested resource is unavailable.");
}

export function requireOpenEvent(state: EventState): void {
  if (state !== "open") {
    throw new PilotError(409, "event_not_open", "The event is not open.");
  }
}

export async function requireEventMember(
  db: Pool | PoolClient,
  eventId: string,
  subject: string,
  options: { organizerOnly?: boolean; lock?: boolean } = {},
): Promise<EventSummary> {
  const result = await db.query<EventSummary>(
    `SELECT e.id, e.private_title AS title, e.slug, m.role, e.state
     FROM events e
     JOIN memberships m ON m.event_id = e.id
     WHERE e.id = $1 AND m.subject_id = $2
       AND (NOT $3::boolean OR m.role = 'organizer')
     ${options.lock ? "FOR SHARE OF e" : ""}`,
    [eventId, subject, options.organizerOnly ?? false],
  );
  const event = result.rows[0];
  if (!event) throw notFound();
  return event;
}

export async function inTransaction<T>(work: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await getDbPool().connect();
  let discard = false;
  try {
    await db.query("BEGIN");
    const result = await work(db);
    await db.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await db.query("ROLLBACK");
    } catch {
      discard = true;
    }
    throw error;
  } finally {
    db.release(discard);
  }
}

export async function writeAudit(
  db: PoolClient,
  eventId: string,
  subject: string,
  type: AuditType,
  affectedId: string,
): Promise<void> {
  await db.query(
    `INSERT INTO audit_events (event_id, actor_subject, type, affected_id, outcome)
     VALUES ($1, $2, $3, $4, 'success')`,
    [eventId, subject, type, affectedId],
  );
}
