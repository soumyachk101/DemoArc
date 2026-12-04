/**
 * [INPUT]: Uses a pilot session, an event UUID, and the demo service.
 * [OUTPUT]: GET lists member-visible demos. POST creates an owned draft.
 * [POS]: Provides the event-scoped demo collection.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { createDemo, listDemos } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readId, readJsonObject, readTitle } from "@/server/pilot/http";

export function GET(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => listDemos(subject, await readId(context)));
}

export function POST(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const eventId = await readId(context);
    const body = await readJsonObject(request);
    return createDemo(subject, eventId, readTitle(body));
  }, 201);
}
