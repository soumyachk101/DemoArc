/**
 * [INPUT]: Uses a pilot session, a demo UUID, and optional versioned draft contents on PUT.
 * [OUTPUT]: GET returns the owner's draft. PUT returns the saved draft version.
 * [POS]: Exposes private read and edit access to the demo owner.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { readDraft, saveDraft } from "@/server/pilot/demos";
import { type IdContext, pilotResponse, readExpectedVersion, readId, readJsonObject } from "@/server/pilot/http";

export function GET(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => readDraft(subject, await readId(context)));
}

export function PUT(request: Request, context: IdContext): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const demoId = await readId(context);
    const body = await readJsonObject(request);
    return saveDraft(subject, demoId, readExpectedVersion(body), body.payload);
  });
}
