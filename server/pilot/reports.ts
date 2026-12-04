/**
 * [INPUT]: Uses an authenticated reporter, published demo slug, and fixed reason code.
 * [OUTPUT]: Queues reports and exposes only event-scoped review records to organizers.
 * [POS]: Keeps reporter subjects and arbitrary visitor text out of the review screen.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { getDbPool } from "@/server/db";
import { inTransaction, notFound, requireEventMember } from "./domain";
import { invalidRequest } from "./http";
import { enforceLimit } from "./limits";
import { publicSlugPattern } from "./runs";

const reasons = ["private_data", "misleading", "inappropriate"] as const;
type Reason = typeof reasons[number];
export type DemoReport = { id: string; demoId: string; title: string; reason: Reason };

export async function reportDemo(subject: string, slug: unknown, reason: unknown) {
  if (typeof slug !== "string" || !publicSlugPattern.test(slug)) throw notFound();
  if (!reasons.some((value) => value === reason)) throw invalidRequest("Choose a reason for this report.", "/reason");
  await enforceLimit("demo-report", subject, 8);
  return inTransaction(async (db) => {
    const { rows: [demo] } = await db.query<{ id: string }>(
      "SELECT id FROM demos WHERE public_slug = $1 AND visibility = 'published' FOR SHARE", [slug],
    );
    if (!demo) throw notFound();
    await db.query(`INSERT INTO demo_reports (demo_id, reporter_subject, reason)
      VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [demo.id, subject, reason]);
    return { received: true };
  });
}

export async function listReports(subject: string, eventId: string) {
  const db = getDbPool();
  await requireEventMember(db, eventId, subject, { organizerOnly: true });
  const { rows } = await db.query<DemoReport>(
    `SELECT p.id, d.id AS "demoId", r.payload ->> 'title' AS title, p.reason
     FROM demo_reports p JOIN demos d ON d.id = p.demo_id
     JOIN demo_revisions r ON r.demo_id = d.id AND r.id = d.current_revision_id
     WHERE d.event_id = $1 AND p.reviewed_at IS NULL ORDER BY p.created_at, p.id LIMIT 100`,
    [eventId],
  );
  return { reports: rows };
}

export async function reviewReport(subject: string, eventId: string, reportId: string) {
  const db = getDbPool();
  await requireEventMember(db, eventId, subject, { organizerOnly: true });
  const result = await db.query(
    `UPDATE demo_reports p SET reviewed_at = COALESCE(reviewed_at, clock_timestamp())
     FROM demos d WHERE d.id = p.demo_id AND d.event_id = $1 AND p.id = $2`,
    [eventId, reportId],
  );
  if (!result.rowCount) throw notFound();
  return { reviewed: true };
}
