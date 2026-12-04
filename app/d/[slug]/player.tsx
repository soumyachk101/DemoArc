/**
 * [INPUT]: Uses the safe demo summary and scoped run, action, and session routes.
 * [OUTPUT]: Presents a disclosed simulation stage with start, resume, replay, and recovery controls.
 * [POS]: Keeps the last request ID for a retry and renders only the server-projected step.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, RequestError, useTask } from "@/app/workspace/client";
import { type Play, StepPanel } from "@/app/workspace/step-panel";

type Summary = { title: string; disclosure: string; task: string };
type Call = { path: "run" | "action"; body: { requestId: string; actionId?: string; expectedStepId?: string } };

export function Player({ slug, summary }: { slug: string; summary: Summary }) {
  const [play, setPlay] = useState<Play | null>(null);
  const [checking, setChecking] = useState(true);
  const [sessionIssue, setSessionIssue] = useState<RequestError | null>(null);
  const [restoreCount, setRestoreCount] = useState(0);
  const lastCall = useRef<Call>(null);
  const recoveryControl = useRef<HTMLButtonElement>(null);
  const unavailableHeading = useRef<HTMLHeadingElement>(null);
  const { pending, error, run } = useTask();
  const base = `/d/${slug}`;
  const issue = error ?? sessionIssue;
  const unavailable = issue?.status === 404;
  const restart = sessionIssue?.status === 410 || sessionIssue?.code === "run_required";
  const stale = issue?.code === "stale_step";

  useEffect(() => {
    let ignore = false;
    api<{ run: Play | null }>(`${base}/session`).then(({ run }) => {
      if (!ignore) setPlay(run);
    }, (failure: unknown) => {
      if (!ignore) setSessionIssue(failure instanceof RequestError
        ? failure : new RequestError("Connection interrupted. Try again.", 0));
    }).finally(() => { if (!ignore) setChecking(false); });
    return () => { ignore = true; };
  }, [base, restoreCount]);

  useEffect(() => {
    if (unavailable) unavailableHeading.current?.focus();
    else if (!checking && !pending && (issue || restoreCount > 0)) recoveryControl.current?.focus();
  }, [checking, issue, pending, restoreCount, unavailable]);

  function send(path: Call["path"], actionId?: string) {
    const expectedStepId = actionId ? play?.step.id : undefined;
    void run(async () => {
      const previous = lastCall.current;
      const sameAction = previous?.path === path && previous.body.actionId === actionId &&
        previous.body.expectedStepId === expectedStepId;
      const body = sameAction
        ? previous.body
        : { requestId: crypto.randomUUID(), actionId, expectedStepId };
      lastCall.current = { path, body };
      try {
        const result = await api<Play>(`${base}/${path}`, "POST", body);
        lastCall.current = null;
        setSessionIssue(null);
        setPlay(result);
      } catch (failure) {
        if (failure instanceof RequestError) {
          if ([409, 410].includes(failure.status)) lastCall.current = null;
          if (failure.status === 410 || failure.code === "run_required") setSessionIssue(failure);
        }
        throw failure;
      }
    });
  }

  function reloadStep() {
    setChecking(true);
    setSessionIssue(null);
    setRestoreCount((count) => count + 1);
  }

  return (
    <section className="public-page">
      {unavailable
        ? <h1 ref={unavailableHeading} tabIndex={-1}>This demo isn’t available.</h1>
        : <h1>{summary.title}</h1>}
      <div className="stage">
        <p className="stage-disclosure">{summary.disclosure}</p>
        <div className="stage-panel stack">
          <p className="error public-error" role="alert">{unavailable ? null : issue?.message}</p>
          {unavailable ? <p className="subtle">Ask the person who shared the demo for a current link.</p>
            : checking ? <>
              <p className="stage-task">{summary.task}</p>
              <p className="subtle" role="status">Checking for a previous run…</p>
            </>
            : stale ? <div>
              <button type="button" ref={recoveryControl} onClick={() => window.location.reload()}>Reload current step</button>
            </div>
            : play && !restart ? <StepPanel play={play} pending={pending}
              onAction={(id) => send("action", id)} onRestart={() => send("run")} />
            : <>
              {!restart && <p className="stage-task">{summary.task}</p>}
              <div>
                {sessionIssue && !restart
                  ? <button type="button" ref={recoveryControl} onClick={reloadStep}>Retry connection</button>
                  : <button type="button" ref={recoveryControl} onClick={() => send("run")} disabled={pending}>
                    {pending ? "Starting…" : restart ? "Start again" : "Start simulation"}
                  </button>}
              </div>
            </>}
        </div>
      </div>
      {!unavailable && <p><Link className="support-link" href={`/report#demo=${slug}`}>Report this demo</Link></p>}
    </section>
  );
}
