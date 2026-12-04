/**
 * [INPUT]: Uses a public demo slug, a request UUID, and the optional browser cookie.
 * [OUTPUT]: Starts or replays a run and sets route-scoped HttpOnly cookies.
 * [POS]: Pins the published revision before returning the first step.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { type NextRequest, NextResponse } from "next/server";
import { readJsonObject, readRequestKey } from "@/server/pilot/http";
import { beginRun } from "@/server/pilot/runs";
import { newCredential, playResponse, readCredential, setCredential } from "../transport";

export function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return playResponse(request, context, "start", async (slug) => {
    const requestId = readRequestKey((await readJsonObject(request, false, 1024)).requestId);
    const browser = readCredential(request, "browser") ?? newCredential();
    const { token, receipt } = await beginRun(slug, browser, requestId);
    const response = NextResponse.json(receipt, { status: 201 });
    setCredential(response, slug, "browser", browser);
    setCredential(response, slug, "run", token);
    return response;
  });
}
