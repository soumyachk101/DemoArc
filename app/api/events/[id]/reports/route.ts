/**
 * [INPUT]: Uses the organizer session and the event and report UUIDs.
 * [OUTPUT]: Lists open reports and records a review acknowledgement.
 * [POS]: Keeps the takedown queue private to the event organizer.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { type IdContext, pilotResponse, readId, readJsonObject, readRequestKey } from "@/server/pilot/http";
import { listReports, reviewReport } from "@/server/pilot/reports";

export function GET(request: Request, context: IdContext) {
  return pilotResponse(request, async (subject) => listReports(subject, await readId(context)));
}

export function POST(request: Request, context: IdContext) {
  return pilotResponse(request, async (subject) => {
    const { reportId } = await readJsonObject(request, false, 1024);
    return reviewReport(subject, await readId(context), readRequestKey(reportId, "reportId"));
  });
}
