/**
 * [INPUT]: Uses pilot membership, invite, audit, and public run records.
 * [OUTPUT]: Lists and creates events, issues and consumes invites, and reads organizer metrics.
 * [POS]: Owns event membership transitions and the event-wide run cohort.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { getDbPool } from "@/server/db";
import {
  type EventSummary,
  inTransaction,
  notFound,
  PilotError,
  requireEventMember,
  requireOpenEvent,
  writeAudit,
} from "./domain";
import { enforceLimit, hashToken } from "./limits";

const inviteTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export async function listEvents(subject: string): Promise<{ events: EventSummary[] }> {
  const { rows } = await getDbPool().query<EventSummary>(
    `SELECT e.id, e.private_title AS title, e.slug, m.role, e.state
     FROM memberships m
     JOIN events e ON e.id = m.event_id
     WHERE m.subject_id = $1
     ORDER BY e.created_at DESC, e.id`,
    [subject],
  );
  return { events: rows };
}

export function canCreateEvent(subject: string): boolean {
  const allowlist = process.env.PILOT_ORGANIZER_SUBJECTS?.split(",").map((value) => value.trim());
  return allowlist?.includes(subject) ?? false;
}

export async function createEvent(subject: string, title: string): Promise<EventSummary> {
  if (!canCreateEvent(subject)) {
    throw new PilotError(403, "organizer_required", "Your account cannot create pilot events.");
  }

  await enforceLimit("event-create", subject, 10);
  return inTransaction(async (db) => {
    const { rows: [event] } = await db.query<Omit<EventSummary, "role">>(
      `INSERT INTO events (organizer_subject, slug, private_title, public_title, state)
       VALUES ($1, $2, $3, $3, 'open')
       RETURNING id, private_title AS title, slug, state`,
      [subject, randomUUID(), title],
    );
    await db.query(
      "INSERT INTO memberships (event_id, subject_id, role) VALUES ($1, $2, 'organizer')",
      [event.id, subject],
    );
    await writeAudit(db, event.id, subject, "event_created", event.id);
    return { ...event, role: "organizer" };
  });
}

export async function changeEventState(subject: string, eventId: string, open: boolean) {
  return inTransaction(async (db) => {
    await requireEventMember(db, eventId, subject, { organizerOnly: true });
    const state = open ? "open" : "closed";
    const updated = await db.query("UPDATE events SET state = $2 WHERE id = $1 AND state <> $2", [eventId, state]);
    if (updated.rowCount) {
      if (!open) await db.query(`UPDATE invites SET expires_at = LEAST(expires_at, clock_timestamp())
        WHERE event_id = $1 AND consumed_by IS NULL`, [eventId]);
      await writeAudit(db, eventId, subject, open ? "event_opened" : "event_closed", eventId);
    }
    return { state };
  });
}

export async function readDirectory(slug: string) {
  const { rows } = await getDbPool().query<{ title: string; demos: { title: string; href: string }[] }>(
    `SELECT e.public_title AS title,
       COALESCE(jsonb_agg(jsonb_build_object('title', r.payload ->> 'title', 'href', '/d/' || d.public_slug)
         ORDER BY (r.payload ->> 'title'), d.id) FILTER (WHERE r.id IS NOT NULL), '[]'::jsonb) AS demos
     FROM events e
     LEFT JOIN demos d ON d.event_id = e.id AND d.visibility = 'published'
     LEFT JOIN demo_revisions r ON r.demo_id = d.id AND r.id = d.current_revision_id AND r.schema_version = 1
     WHERE e.slug = $1 AND e.state IN ('open', 'closed')
     GROUP BY e.id`,
    [slug],
  );
  return rows[0] ?? null;
}

export async function mintInvite(subject: string, eventId: string): Promise<string> {
  await enforceLimit("invite-create", subject, 15);
  return inTransaction(async (db) => {
    const event = await requireEventMember(db, eventId, subject, { organizerOnly: true, lock: true });
    requireOpenEvent(event.state);
    const token = randomBytes(32).toString("base64url");
    const { rows: [invite] } = await db.query<{ id: string }>(
      `INSERT INTO invites (event_id, token_hash, expires_at)
       VALUES ($1, $2, clock_timestamp() + INTERVAL '72 hours')
       RETURNING id`,
      [event.id, hashToken(token)],
    );
    await writeAudit(db, event.id, subject, "invite_created", invite.id);
    return token;
  });
}

export async function redeemInvite(subject: string, token: unknown): Promise<{ eventId: string }> {
  await enforceLimit("invite-redeem", subject, 15);
  if (typeof token !== "string") {
    throw new PilotError(400, "invalid_request", "Provide an invitation token.", "/token");
  }
  if (!inviteTokenPattern.test(token)) throw notFound();

  return inTransaction(async (db) => {
    const { rows: [invite] } = await db.query<{
      id: string;
      eventId: string;
      state: EventSummary["state"];
    }>(
      `SELECT i.id, e.id AS "eventId", e.state
       FROM invites i
       JOIN events e ON e.id = i.event_id
       WHERE i.token_hash = $1
       FOR SHARE OF e`,
      [hashToken(token)],
    );
    if (!invite) throw notFound();

    const { rows: [claim] } = await db.query<{ consumedBy: string | null }>(
      'SELECT consumed_by AS "consumedBy" FROM invites WHERE id = $1 FOR UPDATE',
      [invite.id],
    );
    if (!claim) throw notFound();
    if (claim.consumedBy === subject) return { eventId: invite.eventId };
    if (claim.consumedBy !== null) {
      throw new PilotError(409, "invite_consumed", "This invitation has already been claimed.");
    }
    if (invite.state !== "open") throw notFound();

    const consumed = await db.query(
      `UPDATE invites SET consumed_by = $2, consumed_at = clock_timestamp()
       WHERE id = $1 AND expires_at > clock_timestamp()`,
      [invite.id, subject],
    );
    if (!consumed.rowCount) throw notFound();
    await db.query(
      `INSERT INTO memberships (event_id, subject_id, role) VALUES ($1, $2, 'builder')
       ON CONFLICT (event_id, subject_id) DO NOTHING`,
      [invite.eventId, subject],
    );
    await writeAudit(db, invite.eventId, subject, "invite_redeemed", invite.id);
    return { eventId: invite.eventId };
  });
}

function readMetricDate(value: string | null, name: "from" | "to", fallback: Date): string {
  if (value === null) return fallback.toISOString().slice(0, 10);
  if (/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value) {
      return value;
    }
  }
  throw new PilotError(400, "invalid_request", "Use a calendar date in YYYY-MM-DD format.", `/${name}`);
}

type DemoMetrics = { id: string; title: string; starts: number; completed: number };

export async function readEventMetrics(
  subject: string,
  eventId: string,
  filters: URLSearchParams,
): Promise<{ demos: DemoMetrics[]; starts: number; completed: number }> {
  const db = getDbPool();
  await requireEventMember(db, eventId, subject, { organizerOnly: true });

  const today = new Date();
  const prior = new Date(today.getTime());
  prior.setUTCDate(prior.getUTCDate() - 29);
  const from = readMetricDate(filters.get("from"), "from", prior);
  const to = readMetricDate(filters.get("to"), "to", today);
  if (from > to) {
    throw new PilotError(400, "invalid_request", "The end date must be on or after the start date.", "/to");
  }

  const { rows } = await db.query<{
    id: string;
    title: string;
    starts: string;
    completed: string;
  }>(
    `WITH event_demos AS (
       SELECT d.id, revision.payload ->> 'title' AS title
       FROM demos d
       JOIN demo_revisions revision ON revision.id = d.current_revision_id AND revision.demo_id = d.id
       WHERE d.event_id = $1
     ), counts AS (
       SELECT r.demo_id, COUNT(*) AS starts,
         COUNT(*) FILTER (WHERE r.state = 'completed') AS completed
       FROM runs r JOIN event_demos d ON d.id = r.demo_id
       WHERE r.created_at >= ($2::date::timestamp AT TIME ZONE 'UTC')
         AND r.created_at < (($3::date + 1)::timestamp AT TIME ZONE 'UTC')
       GROUP BY r.demo_id
       UNION ALL
       SELECT m.demo_id, SUM(m.starts), SUM(m.completed)
       FROM demo_daily_metrics m JOIN event_demos d ON d.id = m.demo_id
       WHERE m.cohort_day BETWEEN $2 AND $3 GROUP BY m.demo_id
     )
     SELECT d.id, d.title, COALESCE(SUM(c.starts), 0) AS starts, COALESCE(SUM(c.completed), 0) AS completed
     FROM event_demos d LEFT JOIN counts c ON c.demo_id = d.id
     GROUP BY d.id, d.title ORDER BY d.title, d.id`,
    [eventId, from, to],
  );
  const demos = rows.map((row) => ({
    ...row,
    starts: Number(row.starts),
    completed: Number(row.completed),
  }));
  return {
    demos,
    starts: demos.reduce((total, demo) => total + demo.starts, 0),
    completed: demos.reduce((total, demo) => total + demo.completed, 0),
  };
}
