/**
 * [INPUT]: Uses the invitation fragment and the current participant’s identity.
 * [OUTPUT]: Claims the invitation after authentication and opens the event workspace.
 * [POS]: Sends the token only in the authenticated invitation request body.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, useTask } from "@/app/workspace/client";
import { Identity, useFragment } from "@/app/workspace/identity";

export function Invitation({ signedIn }: { signedIn: boolean }) {
  const token = useFragment("token");
  const [authorized, setAuthorized] = useState(signedIn);
  const claimHeading = useRef<HTMLHeadingElement>(null);
  const { pending, error, run } = useTask();

  useEffect(() => {
    if (authorized && !signedIn) claimHeading.current?.focus();
  }, [authorized, signedIn]);

  function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const result = await api<{ eventId: string }>("/api/invites/redeem", "POST", { token });
      window.location.replace(`/?event=${result.eventId}`);
    });
  }

  return (
    <section className="public-page public-form-page">
      <h1>Event invitation</h1>
      {!token ? (
        <div className="surface stack-tight">
          <h2>This invitation isn’t available.</h2>
          <p className="subtle">Open the full link from your event organizer.</p>
        </div>
      ) : !authorized ? (
        <div className="stack">
          <p className="subtle">Sign in or create an account to accept your invitation.</p>
          <Identity onSignedIn={() => setAuthorized(true)} />
        </div>
      ) : (
        <form className="surface stack" onSubmit={accept}>
          <h2 ref={claimHeading} tabIndex={-1}>Join the event workspace</h2>
          <p className="error public-error" role="alert">{error?.message}</p>
          <div><button type="submit" disabled={pending}>{pending ? "Accepting invitation…" : "Accept invitation"}</button></div>
        </form>
      )}
    </section>
  );
}
