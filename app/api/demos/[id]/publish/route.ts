/**
 * [INPUT]: Uses a pilot session, a demo UUID, and the expected draft version.
 * [OUTPUT]: POST returns the public URL and immutable revision number.
 * [POS]: Exposes publication of a stored draft to its owner.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { publishDemo } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readExpectedVersion, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const demoId = await readId(context);
    const body = await readJsonObject(request);
    return publishDemo(subject, demoId, readExpectedVersion(body));
  });
}
