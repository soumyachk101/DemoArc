/**
 * [INPUT]: Uses a pilot session and the event membership service.
 * [OUTPUT]: GET lists accessible events. POST creates an open event.
 * [POS]: Provides the authenticated event collection.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createEvent, listEvents } from "@/server/pilot/events";
import { pilotResponse, readJsonObject, readTitle } from "@/server/pilot/http";

export function GET(request: Request): Promise<Response> {
  return pilotResponse(request, listEvents);
}

export function POST(request: Request): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const body = await readJsonObject(request);
    return createEvent(subject, readTitle(body));
  }, 201);
}
