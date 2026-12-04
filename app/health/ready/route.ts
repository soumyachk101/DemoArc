/**
 * [INPUT]: Uses the shared PostgreSQL pool for a connectivity query.
 * [OUTPUT]: Reports readiness or a redacted 503 response.
 * [POS]: Lets operators detect a database outage through the app's own connection.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { getDbPool } from "@/server/db";

export async function GET() {
  let ready: boolean;
  try {
    await getDbPool().query("SELECT 1");
    ready = true;
  } catch {
    ready = false;
  }

  return Response.json({ status: ready ? "ok" : "unavailable" }, {
    status: ready ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
