/**
 * [INPUT]: Uses a pilot session, an event UUID, and optional UTC date bounds.
 * [OUTPUT]: GET returns per-demo and event-wide public run counts.
 * [POS]: Exposes event metrics to the organizer.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { readEventMetrics } from "@/server/pilot/events";
import { type IdContext, pilotResponse, readId } from "@/server/pilot/http";

export function GET(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const eventId = await readId(context);
    return readEventMetrics(subject, eventId, new URL(request.url).searchParams);
  });
}
