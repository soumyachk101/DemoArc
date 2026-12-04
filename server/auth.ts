/**
 * [INPUT]: Uses the shared PostgreSQL pool, APP_ORIGIN, AUTH_SECRET, and optional Google OAuth credentials.
 * [OUTPUT]: Provides the identity handlers and shares a verified session across one server render.
 * [POS]: Owns identity and session cookies. Event membership is separate from identity.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import "server-only";
import { betterAuth } from "better-auth";
import { getSessionCookie } from "better-auth/cookies";
import { headers } from "next/headers";
import { cache } from "react";
import { getDbPool } from "@/server/db";

let auth: ReturnType<typeof createAuth> | undefined;

function createAuth() {
  const configuredOrigin = process.env.APP_ORIGIN;
  if (!configuredOrigin) throw new Error("Set APP_ORIGIN to the site's HTTP or HTTPS origin.");

  const origin = URL.parse(configuredOrigin);
  if (!origin) throw new Error("APP_ORIGIN must be a valid origin.");

  const isLoopback = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname);
  const validOrigin = configuredOrigin === origin.origin || configuredOrigin === `${origin.origin}/`;
  if (!validOrigin || (origin.protocol !== "https:" && !(origin.protocol === "http:" && isLoopback))) {
    throw new Error("APP_ORIGIN must be an HTTPS origin or an HTTP loopback origin.");
  }

  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Set AUTH_SECRET to at least 32 random characters.");
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();

  return betterAuth({
    baseURL: origin.origin,
    secret,
    database: getDbPool(),
    emailAndPassword: { enabled: true, minPasswordLength: 12 },
    socialProviders: clientId && clientSecret ? { google: { clientId, clientSecret } } : {},
    account: { encryptOAuthTokens: true },
    onAPIError: { errorURL: `${origin.origin}/sign-in` },
    advanced: { useSecureCookies: origin.protocol === "https:" },
    rateLimit: { enabled: true, storage: "database" },
    logger: { disabled: true },
  });
}

export function getAuth() {
  auth ??= createAuth();
  return auth;
}

export const getPageSession = cache(async () => {
  const requestHeaders = await headers();
  if (!getSessionCookie(requestHeaders)) return null;
  return getAuth().api.getSession({ headers: requestHeaders });
});
