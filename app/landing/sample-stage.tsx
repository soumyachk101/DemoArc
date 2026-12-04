/**
 * [INPUT]: Receives the projected fixture entry step from the landing page and uses sample-stage.module.css.
 * [OUTPUT]: Exports SampleStep and SampleStage. Native controls follow projected choices and focus the next heading.
 * [POS]: Places the decision preview, in-memory playback, and selected evidence inside the landing hero.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./sample-stage.module.css";

export type SampleStep = {
  id: string;
  title: string;
  body: string;
  actions: { id: string; label: string; next: SampleStep }[];
};

export function SampleStage({ start }: { start: SampleStep }) {
  const [playback, setPlayback] = useState<{ step: SampleStep; evidence?: string } | null>(null);
  const step = playback?.step;
  const heading = useRef<HTMLHeadingElement>(null);
  const phase = !step || step.id === start.id ? "Introduction" : step.actions.length ? "Evidence" : "Outcome";
  const firstDecision = start.actions.length === 1 ? start.actions[0].next : start;

  useEffect(() => {
    if (step) heading.current?.focus();
  }, [step]);

  return (
    <div className={styles.player}>
      <div key={step?.id ?? "preview"} className={styles.screen}>
        <div className={styles.copy}>
          <h3 ref={heading} tabIndex={step ? -1 : undefined} className={styles.title}>
            {step?.title ?? "Which evidence would you include?"}
          </h3>
          {step ? <p>{step.body}</p> : (
            <ul role="list" className={styles.paths} aria-label="Sample evidence options">
              {firstDecision.actions.map(({ id, label }) => (
                <li key={id}><span className={styles.option}>{label}</span></li>
              ))}
            </ul>
          )}
          {step?.actions.length === 0 && playback?.evidence && (
            <dl className={styles.receipt}>
              <dt>Evidence selected</dt>
              <dd>{playback.evidence}</dd>
            </dl>
          )}
        </div>

        {step && step.actions.length > 0 ? (
          <ul role="list" className={step.actions.length > 1 ? styles.paths : styles.actions}>
            {step.actions.map(({ id, label, next }) => (
              <li key={id}>
                <button
                  type="button"
                  className={step.actions.length > 1 ? styles.choice : styles.primary}
                  onClick={() => setPlayback({ step: next, evidence: step.actions.length > 1 ? label : playback?.evidence })}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <button type="button" className={styles.primary} onClick={() => setPlayback({ step: start })}>
            {!step && <span aria-hidden="true" className={styles.playIcon} />}
            {step ? "Start again" : "Start simulation"}
          </button>
        )}
      </div>
      <ol role="list" aria-label="Sample progress" className={styles.progress}>
        {["Introduction", "Evidence", "Outcome"].map((label) => (
          <li key={label} aria-current={step && label === phase ? "step" : undefined}>{label}</li>
        ))}
      </ol>
    </div>
  );
}
