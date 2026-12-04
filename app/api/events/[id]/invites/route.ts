/**
 * [INPUT]: Uses a pilot session, an event UUID, and the organizer invitation service.
 * [OUTPUT]: POST returns a one-time invitation URL with a fragment token.
 * [POS]: Exposes invitation issuance to event organizers.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { mintInvite } from "@/server/pilot/events";
import { getAppOrigin, type IdContext, pilotResponse, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const eventId = await readId(context);
    await readJsonObject(request, true);
    const origin = getAppOrigin();
    const token = await mintInvite(subject, eventId);
    return { inviteUrl: `${origin}/invite#token=${token}` };
  }, 201);
}
