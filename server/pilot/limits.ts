/**
 * [INPUT]: Uses PostgreSQL and endpoint budgets keyed by hashed subjects, demo slugs, or run tokens.
 * [OUTPUT]: Enforces one-minute limits shared across application instances.
 * [POS]: Counts requests without storing IP addresses or raw tokens.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { createHash } from "node:crypto";
import { getDbPool } from "@/server/db";
import { PilotError } from "./domain";

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

export async function enforceLimit(scope: string, key: string, budget: number): Promise<void> {
  const { rows: [counter] } = await getDbPool().query<{ hits: number; retryAfter: number }>(
    `WITH limits_clock AS (SELECT date_trunc('minute', statement_timestamp()) AS start)
     INSERT INTO request_limits (scope, budget_key, window_start, hits)
     SELECT $1, $2, start, 1 FROM limits_clock
     ON CONFLICT (scope, budget_key, window_start) DO UPDATE
       SET hits = LEAST(request_limits.hits + 1, ($3::integer + 1))
     RETURNING hits, CEIL(EXTRACT(EPOCH FROM (
       window_start + INTERVAL '1 minute' - statement_timestamp()
     )))::integer AS "retryAfter"`,
    [scope, hashToken(key), budget],
  );
  if (counter.hits > budget) {
    throw new PilotError(429, "rate_limited", "Too many requests. Try again shortly.", undefined, counter.retryAfter);
  }
}
