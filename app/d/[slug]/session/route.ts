/**
 * [INPUT]: Uses the public slug and optional scoped cookies.
 * [OUTPUT]: Restores a playable step or prepares the same-browser start retry scope.
 * [POS]: Reads play state without creating a run or recording a start.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { type NextRequest, NextResponse } from "next/server";
import { resumeRun } from "@/server/pilot/runs";
import { newCredential, playResponse, readCredential, setCredential } from "../transport";

export function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return playResponse(request, context, "session", async (slug) => {
    const run = await resumeRun(slug, readCredential(request, "run"));
    const response = NextResponse.json({ run });
    if (!readCredential(request, "browser")) setCredential(response, slug, "browser", newCredential());
    return response;
  });
}
