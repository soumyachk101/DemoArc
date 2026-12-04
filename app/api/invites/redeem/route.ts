/**
 * [INPUT]: Uses a pilot session and a token from a JSON request body.
 * [OUTPUT]: POST returns the event ID after a successful invitation claim.
 * [POS]: Exposes invitation redemption after sign-in.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { redeemInvite } from "@/server/pilot/events";
import { pilotResponse, readJsonObject } from "@/server/pilot/http";

export function POST(request: Request): Promise<Response> {
  return pilotResponse(request, async (subject) => {
    const { token } = await readJsonObject(request);
    return redeemInvite(subject, token);
  });
}
