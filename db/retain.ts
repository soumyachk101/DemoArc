/**
 * [INPUT]: Uses the disposable or operator-configured DATABASE_URL and forward-only schema.
 * [OUTPUT]: Expires leases, preserves daily counts, and purges raw runs and old counters.
 * [POS]: Runs as a scheduled CLI task without a queue or application worker.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

async function retain(connectionString: string) {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 3_000 });
  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(1432227150, 2)");
      // Preserve the application’s demo-before-run lock order during concurrent takedowns.
      await client.query(`SELECT d.id FROM demos d
        WHERE EXISTS (
          SELECT 1 FROM runs r WHERE r.demo_id = d.id AND (
            r.created_at <= now() - INTERVAL '30 days' OR (r.state = 'active' AND r.expires_at <= now())
          )
        )
        ORDER BY d.id FOR SHARE OF d`);
      const expired = await client.query(`UPDATE runs SET state = 'expired'
        WHERE state = 'active' AND expires_at <= now()`);
      const { rows: [rollup] } = await client.query<{ purged: string; preserved: string }>(`
        WITH purged AS (
          DELETE FROM runs WHERE created_at <= now() - INTERVAL '30 days'
          RETURNING demo_id, created_at, state
        ),
        saved AS (
          INSERT INTO demo_daily_metrics (demo_id, cohort_day, starts, completed)
          SELECT demo_id, (created_at AT TIME ZONE 'UTC')::date,
            COUNT(*), COUNT(*) FILTER (WHERE state = 'completed')
          FROM purged
          GROUP BY demo_id, (created_at AT TIME ZONE 'UTC')::date
          ON CONFLICT (demo_id, cohort_day) DO UPDATE SET
            starts = demo_daily_metrics.starts + EXCLUDED.starts,
            completed = demo_daily_metrics.completed + EXCLUDED.completed
          RETURNING demo_id
        )
        SELECT (SELECT COUNT(*) FROM purged) AS purged, (SELECT COUNT(*) FROM saved) AS preserved`);
      const released = await client.query(`DELETE FROM demo_daily_metrics
        WHERE cohort_day <= (now() AT TIME ZONE 'UTC')::date - 90`);
      const limits = await client.query(`DELETE FROM request_limits WHERE window_start < now() - INTERVAL '1 day'`);
      if (Number(rollup.purged) || released.rowCount) {
        await client.query(`INSERT INTO audit_events (type, affected_id, outcome)
          VALUES ('retention_purged', $1, 'success')`, [randomUUID()]);
      }
      await client.query("COMMIT");
      console.info(`Expired ${expired.rowCount} leases. Purged ${rollup.purged} runs, retained ${rollup.preserved} daily buckets, removed ${released.rowCount} old buckets and ${limits.rowCount} limit counters.`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Set DATABASE_URL before running retention.");
  process.exitCode = 1;
} else {
  try {
    await retain(connectionString);
  } catch {
    console.error("Retention failed. The transaction was rolled back.");
    process.exitCode = 1;
  }
}
