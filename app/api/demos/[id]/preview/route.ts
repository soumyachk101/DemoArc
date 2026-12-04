/**
 * [INPUT]: Uses a pilot session, a demo UUID, and the owner's preview graph and optional action.
 * [OUTPUT]: POST returns the projected step and preview state.
 * [POS]: Exposes the pure runner to the demo owner without persisting play.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { previewDemo } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readId, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const demoId = await readId(context);
    return previewDemo(subject, demoId, await readJsonObject(request));
  });
}
