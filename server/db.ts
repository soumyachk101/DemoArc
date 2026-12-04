/**
 * [INPUT]: Reads DATABASE_URL and uses the node-postgres driver.
 * [OUTPUT]: Provides the shared server connection pool.
 * [POS]: Keeps health and identity on the same database across route modules and development reloads.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { Pool } from "pg";

const processState = globalThis as typeof globalThis & { demoArcPool?: Pool };

export function getDbPool(): Pool {
  if (processState.demoArcPool) return processState.demoArcPool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Set DATABASE_URL before using PostgreSQL.");

  const pool = new Pool({ connectionString, connectionTimeoutMillis: 3_000 });
  pool.on("error", () => console.error("An idle PostgreSQL connection failed."));
  processState.demoArcPool = pool;
  return pool;
}
