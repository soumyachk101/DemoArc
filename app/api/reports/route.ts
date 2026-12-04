/**
 * [INPUT]: Uses the authenticated reporter, published demo slug, and selected reason.
 * [OUTPUT]: Acknowledges a private demo report.
 * [POS]: Accepts bounded submissions from the report form.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { pilotResponse, readJsonObject } from "@/server/pilot/http";
import { reportDemo } from "@/server/pilot/reports";

export function POST(request: Request) {
  return pilotResponse(request, async (subject) => {
    const { demo, reason } = await readJsonObject(request, false, 1024);
    return reportDemo(subject, demo, reason);
  }, 201);
}
