/**
 * [INPUT]: Uses a pilot session, a demo UUID, and the takedown service.
 * [OUTPUT]: POST returns the current visibility after the takedown request.
 * [POS]: Exposes takedown to the owner and the event organizer.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { unpublishDemo } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const demoId = await readId(context);
    await readJsonObject(request, true);
    return unpublishDemo(subject, demoId);
  });
}
