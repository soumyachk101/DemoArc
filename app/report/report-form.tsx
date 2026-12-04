/**
 * [INPUT]: Reads the demo fragment, current sign-in state, and a fixed reason selection.
 * [OUTPUT]: Sends a private report to the organizer’s review queue.
 * [POS]: Avoids collecting free-form visitor data.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { api, useTask } from "@/app/workspace/client";
import { Identity, useFragment } from "@/app/workspace/identity";

export function ReportForm({ signedIn }: { signedIn: boolean }) {
  const slug = useFragment("demo");
  const valid = slug && /^[0-9a-f]{32}$/.test(slug);
  const [authorized, setAuthorized] = useState(signedIn);
  const [sent, setSent] = useState(false);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const sentHeading = useRef<HTMLHeadingElement>(null);
  const { pending, error, run } = useTask();

  useEffect(() => {
    if (sent) sentHeading.current?.focus();
    else if (authorized && !signedIn) formHeading.current?.focus();
  }, [authorized, sent, signedIn]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason");
    void run(async () => {
      await api("/api/reports", "POST", { demo: slug, reason });
      setSent(true);
    });
  }

  return (
    <section className="public-page public-form-page">
      <h1>Report a demo</h1>
      {!valid ? (
        <div className="surface stack-tight">
          <h2>Open the demo first</h2>
          <p className="subtle">Use the “Report this demo” link on the simulation you want to report.</p>
        </div>
      ) : <>
        {sent ? (
          <div className="surface stack-tight">
            <h2 ref={sentHeading} tabIndex={-1}>Report sent</h2>
            <p className="subtle">Your report was sent to the event organizer.</p>
          </div>
        ) : !authorized ? (
          <div className="stack">
            <p className="subtle">Sign in to send a private report to the event organizer.</p>
            <Identity onSignedIn={() => setAuthorized(true)} />
          </div>
        ) : (
          <form className="surface stack" onSubmit={submit}>
            <div className="stack-tight">
              <h2 ref={formHeading} tabIndex={-1}>Why are you reporting this demo?</h2>
              <p className="subtle">Your report goes privately to the event organizer.</p>
            </div>
            <label>
              Reason
              <select defaultValue="" name="reason" required>
                <option value="">Choose a reason</option>
                <option value="private_data">Contains private data</option>
                <option value="misleading">Misrepresents what the simulation does</option>
                <option value="inappropriate">Contains inappropriate content</option>
              </select>
            </label>
            <p className="error public-error" role="alert">{error?.message}</p>
            <div><button type="submit" disabled={pending}>{pending ? "Sending…" : "Send report"}</button></div>
          </form>
        )}
        <p><Link className="support-link" href={`/d/${slug}`}>Return to the demo</Link></p>
      </>}
    </section>
  );
}
