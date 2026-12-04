/**
 * [INPUT]: Uses the HttpOnly run cookie, current step ID, action ID, and request UUID.
 * [OUTPUT]: Returns the next visible step or the receipt for an identical retry.
 * [POS]: Keeps graph transitions and anonymous lease checks on the server.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import type { NextRequest } from "next/server";
import { readJsonObject, readPlayId, readRequestKey } from "@/server/pilot/http";
import { playAction } from "@/server/pilot/runs";
import { playResponse, readCredential } from "../transport";

export function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return playResponse(request, context, "action", async (slug) => {
    const body = await readJsonObject(request, false, 1024);
    const result = await playAction(slug, readCredential(request, "run"),
      readRequestKey(body.requestId), readPlayId(body.expectedStepId, "expectedStepId"),
      readPlayId(body.actionId, "actionId"));
    return Response.json(result);
  });
}
