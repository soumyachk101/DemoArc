/**
 * [INPUT]: Uses the owner’s session and demo UUID.
 * [OUTPUT]: Archives the demo and revokes active runs.
 * [POS]: Makes archival terminal and preserves the original slug reservation.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { archiveDemo } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext) {
  return pilotResponse(request, async (subject) => {
    await readJsonObject(request, true, 1024);
    return archiveDemo(subject, await readId(context));
  });
}
