/**
 * [INPUT]: Uses the organizer session, event UUID, and requested publication-window state.
 * [OUTPUT]: Opens or closes the event and returns its current state.
 * [POS]: Lets organizers freeze new invitations and builder directory changes.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { changeEventState } from "@/server/pilot/events";
import { invalidRequest, type IdContext, pilotResponse, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext) {
  return pilotResponse(request, async (subject) => {
    const { state } = await readJsonObject(request, false, 1024);
    if (state !== "open" && state !== "closed") throw invalidRequest("Choose open or closed.", "/state");
    return changeEventState(subject, await readId(context), state === "open");
  });
}
