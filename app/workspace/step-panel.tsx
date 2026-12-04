/**
 * [INPUT]: Uses a projected runner step and the current play state.
 * [OUTPUT]: Renders play controls, focuses the next heading, and restores focus when a step action fails.
 * [POS]: Keeps focus and action presentation consistent between preview and public play.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { useEffect, useRef } from "react";
import type { PublicStep } from "@/server/runner";

export type Play = { step: PublicStep; state: "active" | "completed" };

export function StepPanel({ play, pending, onAction, onRestart }: {
  play: Play;
  pending: boolean;
  onAction: (id: string) => void;
  onRestart: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const lastAction = useRef<{ button: HTMLButtonElement; stepId: string } | null>(null);
  const { step } = play;
  const complete = step.kind === "outcome";

  useEffect(() => {
    heading.current?.focus();
  }, [step.id, play.state]);

  useEffect(() => {
    if (pending) return;
    const previous = lastAction.current;
    lastAction.current = null;
    if (previous?.stepId === step.id && document.activeElement === document.body) previous.button.focus();
  }, [pending, step.id]);

  function activate(button: HTMLButtonElement, action: () => void) {
    lastAction.current = { button, stepId: step.id };
    action();
  }

  return (
    <div className="step-panel stack">
      <div className="step-heading stack-tight">
        {complete && <p className="step-complete">Simulation complete</p>}
        <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
      </div>
      <p className="step-copy">{step.body}</p>
      {complete ? (
        <div aria-busy={pending}>
          <button type="button" onClick={(event) => activate(event.currentTarget, onRestart)} disabled={pending}>Start again</button>
        </div>
      ) : (
        <ul className="actions stack-tight" role="list" aria-busy={pending}>
          {step.options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className={step.kind === "explain" ? "step-continue" : "secondary step-option"}
                disabled={pending}
                onClick={(event) => activate(event.currentTarget, () => onAction(option.id))}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="hint step-status" role="status">
        {pending ? complete ? "Restarting the simulation…" : "Loading the next step…" : null}
      </p>
    </div>
  );
}
