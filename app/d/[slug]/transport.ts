/**
 * [INPUT]: Uses the public demo slug, scoped cookies, origin guard, and shared request limits.
 * [OUTPUT]: Provides route wrappers and cookie helpers for anonymous play.
 * [POS]: Keeps run credentials out of URLs and JSON responses.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { randomBytes } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { PilotError } from "@/server/pilot/domain";
import { getAppOrigin, requireSameOrigin, safeResponse } from "@/server/pilot/http";
import { enforceLimit } from "@/server/pilot/limits";
import { anonymousTokenPattern, isPublishedSlug } from "@/server/pilot/runs";

type Context = { params: Promise<{ slug: string }> };
type Credential = "browser" | "run";

const cookieLifetime = 60 * 60;

function cookieName(kind: Credential): string {
  const secure = getAppOrigin().startsWith("https:");
  return `${secure ? "__Secure-" : ""}demoarc-${kind}`;
}

export function readCredential(request: NextRequest, kind: Credential): string | undefined {
  const value = request.cookies.get(cookieName(kind))?.value;
  return value && anonymousTokenPattern.test(value) ? value : undefined;
}

export function newCredential(): string {
  return randomBytes(32).toString("base64url");
}

export function setCredential(response: NextResponse, slug: string, kind: Credential, value: string): void {
  response.cookies.set(cookieName(kind), value, {
    path: `/d/${slug}`, secure: getAppOrigin().startsWith("https:"),
    httpOnly: true, sameSite: "lax", maxAge: cookieLifetime,
  });
}

export function playResponse(
  request: NextRequest,
  context: Context,
  scope: "session" | "start" | "action",
  action: (slug: string) => Promise<Response>,
): Promise<Response> {
  return safeResponse(async () => {
    if (request.method === "POST") requireSameOrigin(request);
    const { slug } = await context.params;
    if (!await isPublishedSlug(slug)) throw new PilotError(404, "demo_unavailable", "This demo isn’t available.");
    await enforceLimit(`demo-${scope}`, slug, scope === "action" ? 360 : 120);
    const key = readCredential(request, scope === "action" ? "run" : "browser");
    if (key) await enforceLimit(`viewer-${scope}`, key, scope === "action" ? 90 : 30);
    return action(slug);
  });
}
