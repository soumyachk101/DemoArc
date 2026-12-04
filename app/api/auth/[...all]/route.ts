/**
 * [INPUT]: Uses the server-owned Better Auth adapter.
 * [OUTPUT]: Exposes the identity endpoints under /api/auth.
 * [POS]: Delegates credential requests and session cookies to the adapter.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";

export const { GET, POST } = toNextJsHandler((request) => getAuth().handler(request));
