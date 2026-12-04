/**
 * [INPUT]: Receives same-origin endpoint paths and JSON request bodies from browser screens.
 * [OUTPUT]: Returns typed receipts and preserves safe API errors for inline feedback.
 * [POS]: Shares request and pending-state behavior across workspace and player controls.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { useRef, useState } from "react";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly path?: string,
  ) { super(message); }
}

export async function api<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const issue = result?.error ?? result;
    throw new RequestError(issue?.message ?? "The request could not be completed.", response.status, issue?.code, issue?.path);
  }
  return result as T;
}

export function useTask() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);
  const running = useRef(false);
  const clearError = () => setError(null);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof RequestError ? cause : new RequestError("Connection interrupted. Try again.", 0));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return { pending, error, clearError, run };
}
