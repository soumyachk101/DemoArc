/**
 * [INPUT]: The HTTP request reaches the running application.
 * [OUTPUT]: Reports that the application process answers requests.
 * [POS]: Keeps liveness independent of PostgreSQL availability.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
