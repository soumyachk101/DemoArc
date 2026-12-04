/**
 * [INPUT]: Uses the Better Auth session API, APP_ORIGIN, and pilot domain errors.
 * [OUTPUT]: Provides the authenticated route wrapper and bounded body, UUID, and title readers.
 * [POS]: Keeps transport validation and error redaction at the route boundary.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { getAuth } from "@/server/auth";
import { notFound, PilotError } from "./domain";
import { enforceLimit } from "./limits";

const maxBodyBytes = 64 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const unsafeTitle = /[\u0000\uD800-\uDFFF]|<(?:[!?]|\/?[a-z][^>]*>)/iu;

export type IdContext = { params: Promise<{ id: string }> };

export function getAppOrigin(): string {
  const value = process.env.APP_ORIGIN;
  const origin = value ? URL.parse(value) : null;
  if (!origin || (value !== origin.origin && value !== `${origin.origin}/`)) {
    throw new Error("APP_ORIGIN must be an origin.");
  }
  return origin.origin;
}

export async function pilotResponse(
  request: Request,
  action: (subject: string) => Promise<unknown>,
  status = 200,
): Promise<Response> {
  return safeResponse(async () => {
    if (request.method !== "GET" && request.method !== "HEAD") requireSameOrigin(request);
    const session = await getAuth().api.getSession({ headers: request.headers });
    if (!session?.user.id) {
      throw new PilotError(401, "unauthenticated", "Sign in to continue.");
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      await enforceLimit("workspace-write", session.user.id, 60);
    }
    return Response.json(await action(session.user.id), { status });
  });
}

export function requireSameOrigin(request: Request): void {
  if (request.headers.get("origin") !== getAppOrigin()) {
    throw new PilotError(403, "invalid_origin", "The request must come from this site.");
  }
}

export async function safeResponse(action: () => Promise<Response>): Promise<Response> {
  try {
    const response = await action();
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (cause) {
    const error = cause instanceof PilotError
      ? cause
      : new PilotError(500, "internal_error", "The request could not be completed.");
    const requestId = randomUUID();
    if (error.status === 500 && Math.random() < 0.1) {
      console.error(JSON.stringify({ code: error.code, requestId }));
    }
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (error.retryAfter !== undefined) headers.set("Retry-After", String(error.retryAfter));
    return Response.json({
      error: { code: error.code, message: error.message, requestId, path: error.path },
    }, { status: error.status, headers });
  }
}

export async function readId(context: IdContext): Promise<string> {
  const { id } = await context.params;
  if (!uuidPattern.test(id)) throw notFound();
  return id;
}

export function invalidRequest(message: string, path?: string): PilotError {
  return new PilotError(400, "invalid_request", message, path);
}

function bodyTooLarge(limit: number): PilotError {
  return new PilotError(413, "payload_too_large", `The request body exceeds ${limit / 1024} KiB.`);
}

export async function readJsonObject(
  request: Request,
  allowEmpty = false,
  limit = maxBodyBytes,
): Promise<Record<string, unknown>> {
  if (allowEmpty && !request.body) return {};

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" || !request.body) {
    throw invalidRequest("Send a JSON object using application/json.");
  }
  if (Number(request.headers.get("content-length")) > limit) throw bodyTooLarge(limit);

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) throw bodyTooLarge(limit);
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof PilotError) throw error;
    throw invalidRequest("The request body is not valid JSON.");
  } finally {
    reader.releaseLock();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw invalidRequest("The request body is not valid JSON.");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw invalidRequest("Send a JSON object.");
  }
  return parsed as Record<string, unknown>;
}

export function readRequestKey(value: unknown, field: "requestId" | "reportId" = "requestId"): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw invalidRequest("Provide a UUID.", `/${field}`);
  }
  return value.toLowerCase();
}

export function readPlayId(value: unknown, field: "expectedStepId" | "actionId"): string {
  if (typeof value !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(value)) {
    throw invalidRequest("Provide the current step and an available action.", `/${field}`);
  }
  return value;
}

export function readTitle(body: Record<string, unknown>): string {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || Array.from(title).length > 100 || unsafeTitle.test(title)) {
    throw invalidRequest("Use a plain-text title of 1 to 100 characters.", "/title");
  }
  return title;
}

export function readExpectedVersion(body: Record<string, unknown>): number {
  const { expectedVersion } = body;
  if (typeof expectedVersion !== "number" || !Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw invalidRequest("Provide a positive integer draft version.", "/expectedVersion");
  }
  return expectedVersion;
}
