/**
 * [INPUT]: Uses the owner’s draft, validation paths, preview and publication endpoints, and studio.module.css.
 * [OUTPUT]: Exports Studio for editing the graph, previewing drafts, and publishing saved revisions.
 * [POS]: Holds unsaved edits locally and sends the saved draft version for versioned mutations.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { readDraft } from "@/server/pilot/demos";
import type { DemoStep, DemoV1 } from "@/server/runner";
import { api, useTask } from "@/app/workspace/client";
import { CopyButton } from "@/app/workspace/dashboard";
import { type Play, StepPanel } from "@/app/workspace/step-panel";
import styles from "./studio.module.css";

type Draft = Awaited<ReturnType<typeof readDraft>>;
type Kind = DemoStep["kind"];
type Mutation = "save" | "publish" | "unpublish" | "archive";
const kinds: Record<Kind, string> = { explain: "Explanation", choice: "Choice", sample: "Sample selection", outcome: "Outcome" };

function uid(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function makeStep(step: DemoStep, kind: Kind, target: string): DemoStep {
  if (step.kind === kind) return step;
  const { id, title, body } = step;
  if (kind === "outcome") return { id, kind, title, body };
  if (kind === "explain") return { id, kind, title, body, next: target };
  const options = step.kind === "choice" || step.kind === "sample" ? step.options
    : [{ id: uid("action"), label: "First option", next: target }, { id: uid("action"), label: "Second option", next: target }];
  return { id, kind, title, body, options };
}

export function Studio({ id, draft }: { id: string; draft: Draft }) {
  const [payload, setPayload] = useState(draft.payload);
  const [saved, setSaved] = useState(draft.payload);
  const [version, setVersion] = useState(draft.draftVersion);
  const [visibility, setVisibility] = useState(draft.visibility);
  const [publicUrl, setPublicUrl] = useState(draft.publicUrl);
  const [preview, setPreview] = useState<{ document: DemoV1; play: Play } | null>(null);
  const [review, setReview] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [mutation, setMutation] = useState<Mutation | null>(null);
  const editor = useRef<HTMLElement>(null);
  const reviewPanel = useRef<HTMLDivElement>(null);
  const reviewTrigger = useRef<HTMLButtonElement>(null);
  const task = useTask();
  const player = useTask();
  const current = JSON.stringify(payload);
  const dirty = JSON.stringify(saved) !== current;
  const previewIsEarlier = preview && JSON.stringify(preview.document) !== current;
  const path = `/api/demos/${id}`;
  const issue = (mutation === "save" ? task.error : null) ?? player.error;
  const publicationPending = task.pending && mutation !== "save";

  useEffect(() => {
    if (!issue?.path) return;
    const field = editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?? editor.current?.querySelector<HTMLElement>('[data-invalid="true"]');
    field?.focus();
  }, [issue]);

  useEffect(() => {
    if (review) reviewPanel.current?.focus();
  }, [review]);

  function edit(next: DemoV1) {
    setPayload(next);
    setReview(false);
    setConfirmed(false);
    setNotice("");
    task.clearError();
    player.clearError();
  }

  function updateStep(index: number, step: DemoStep) {
    edit({ ...payload, steps: payload.steps.map((value, position) => position === index ? step : value) });
  }

  function mutate(action: Mutation, update: () => Promise<void>) {
    setMutation(action);
    setNotice("");
    void task.run(update);
  }

  function closeReview() {
    setReview(false);
    setConfirmed(false);
    requestAnimationFrame(() => reviewTrigger.current?.focus());
  }

  function play(actionId?: string, fresh = false) {
    void player.run(async () => {
      const document = fresh ? payload : preview?.document ?? payload;
      const body = actionId ? { payload: document, actionId, expectedStepId: preview?.play.step.id } : { payload: document };
      const result = await api<Play>(`${path}/preview`, "POST", body);
      setPreview({ document, play: result });
    });
  }

  return (
    <section className={styles.studio}>
      <header className={styles.header}>
        <Link className={styles.actionLink} href="/">Workspace</Link>
        <h1>Demo studio</h1>
        <p className={styles.note}>Build one task with sample data and a clear outcome.</p>
        <nav className={styles.actions} aria-label="Studio sections">
          <a className={styles.actionLink} href="#edit-heading">Edit scenario</a>
          <a className={styles.actionLink} href="#preview-heading">Private preview</a>
          <a className={styles.actionLink} href="#publication-heading">Publication</a>
        </nav>
      </header>
      <div className={styles.columns}>
        <section ref={editor} className={`${styles.panel} ${styles.editor}`} aria-labelledby="edit-heading">
          <div className={styles.editorBar}>
            <div>
              <h2 id="edit-heading" tabIndex={-1}>Edit scenario</h2>
              <p className={styles.note}><strong>{dirty ? "Unsaved changes" : "Saved"}</strong> · Draft version {version}</p>
            </div>
            <button type="button" disabled={task.pending || !dirty} onClick={() => mutate("save", async () => {
              const result = await api<{ draftVersion: number }>(`${path}/draft`, "PUT", { payload, expectedVersion: version });
              setVersion(result.draftVersion);
              setSaved(payload);
              setNotice("Draft saved.");
            })}>{task.pending && mutation === "save" ? "Saving draft…" : "Save draft"}</button>
            <p className={styles.error} role="alert">{mutation === "save" && task.error?.message}</p>
            <p className={styles.note} role="status">{mutation === "save" && notice}</p>
          </div>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label>Public title <input maxLength={100} value={payload.title} aria-invalid={issue?.path === "/title" || undefined}
                aria-describedby={issue?.path === "/title" ? "studio-title-error" : undefined}
                onChange={(event) => edit({ ...payload, title: event.target.value })} /></label>
              {issue?.path === "/title" && <p className={styles.error} id="studio-title-error">{issue.message}</p>}
            </div>
            <div className={styles.field}>
              <label>Starting step <Targets steps={payload.steps} value={payload.start}
                aria-invalid={issue?.path === "/start" || undefined}
                aria-describedby={issue?.path === "/start" ? "studio-start-error" : undefined}
                onChange={(start) => edit({ ...payload, start })} /></label>
              {issue?.path === "/start" && <p className={styles.error} id="studio-start-error">{issue.message}</p>}
            </div>
          </div>
          {payload.steps.map((step, index) => <StepFields key={step.id} step={step} steps={payload.steps}
            index={index} issue={issue?.path?.startsWith(`/steps/${index}/`) || issue?.path === `/steps/${index}` ? issue : null}
            onChange={(next) => updateStep(index, next)}
            remove={() => edit({ ...payload, steps: payload.steps.filter(({ id }) => id !== step.id) })}
            canRemove={payload.steps.length > 3} />)}
          <div className={styles.actions}>
            <button type="button" className="secondary" disabled={payload.steps.length >= 12} onClick={() => edit({
              ...payload, steps: [...payload.steps, { id: uid("step"), kind: "outcome", title: "New outcome", body: "" }],
            })}>Add step</button>
            <span className={styles.note}>{payload.steps.length} of 12 steps</span>
          </div>
        </section>
        <div className={styles.companion}>
          <section className={styles.panel} aria-labelledby="preview-heading">
            <div className={styles.field}>
              <h2 id="preview-heading" tabIndex={-1}>Private preview</h2>
              <p className={styles.note}>Play through your current edits without creating public runs.</p>
            </div>
            {preview ? <>
              <div className={styles.previewFrame}>
                <p className={styles.disclosure}>{preview.document.disclosure}</p>
                <StepPanel play={preview.play} pending={player.pending}
                  onAction={(id) => play(id)} onRestart={() => play()} />
              </div>
              {previewIsEarlier && <p className={styles.note}>This run uses the draft from when you started it.</p>}
              <div><button type="button" className="secondary" onClick={() => play(undefined, true)} disabled={player.pending}>
                Preview current edits
              </button></div>
              {player.pending && <p className={styles.note} role="status">Loading preview…</p>}
            </> : <div><button type="button" onClick={() => play(undefined, true)} disabled={player.pending}>
                {player.pending ? "Opening preview…" : "Start preview"}
              </button></div>}
            <p className={styles.error} role="alert">{player.error?.message}</p>
          </section>
          <section className={styles.panel} aria-labelledby="publication-heading">
            <div className={styles.panelHeading}>
              <h2 id="publication-heading" tabIndex={-1}>Publication</h2>
              <span className={styles.state}>{visibility === "published" ? "Published" : visibility === "unpublished" ? "Unpublished" : "Draft"}</span>
            </div>
            {publicUrl && <div className={styles.publicLink}>
              <p className={styles.note}>Unlisted public link</p>
              <div className={styles.actions}>
                <Link className={styles.actionLink} href={publicUrl}>Open published demo</Link>
                <CopyButton href={publicUrl} label="Copy demo link" />
              </div>
              <div><button type="button" className="secondary" disabled={task.pending} onClick={() => mutate("unpublish", async () => {
                await api(`${path}/unpublish`, "POST", {});
                setVisibility("unpublished");
                setPublicUrl(null);
                setNotice("Demo unpublished.");
              })}>{publicationPending && mutation === "unpublish" ? "Unpublishing…" : "Unpublish demo"}</button></div>
            </div>}
            {!review ? <div className={styles.field}>
              {dirty && <p className={styles.note} id="publication-save-hint">Save your changes to review publication.</p>}
              <div><button ref={reviewTrigger} type="button" className="secondary" disabled={task.pending || dirty}
                aria-describedby={dirty ? "publication-save-hint" : undefined}
                onClick={() => { task.clearError(); setReview(true); }}>
                Review publication
              </button></div>
            </div> : <div className={styles.review} ref={reviewPanel} tabIndex={-1}>
              <h3>{saved.title}</h3><p className={styles.disclosure}>{saved.disclosure}</p>
              <label className="check"><input type="checkbox" checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)} />I used synthetic data and removed private information.</label>
              <div className={styles.actions}><button type="button" disabled={task.pending || !confirmed || dirty}
                onClick={() => mutate("publish", async () => {
                const result = await api<{ publicUrl: string; revisionNumber: number }>(`${path}/publish`, "POST", { expectedVersion: version });
                setPublicUrl(result.publicUrl);
                setVisibility("published");
                closeReview();
                setNotice(`Revision ${result.revisionNumber} published.`);
              })}>{publicationPending && mutation === "publish" ? "Publishing…" : "Publish simulation"}</button>
              <button type="button" className="secondary" disabled={task.pending} onClick={closeReview}>
                Cancel review
              </button></div>
            </div>}
            <p className={styles.error} role="alert">{mutation !== "save" && task.error?.message}</p>
            <p className={styles.note} role="status">{mutation !== "save" && notice}</p>
            <details className={styles.archive}>
              <summary>Archive this demo</summary>
              <div className={styles.field}><p className={styles.note}>Archiving ends active runs and permanently retires the link.</p>
                <div><button type="button" className={`secondary ${styles.destructive}`} disabled={task.pending} onClick={() => mutate("archive", async () => {
                  await api(`${path}/archive`, "POST", {});
                  window.location.replace("/");
                })}>{publicationPending && mutation === "archive" ? "Archiving…" : "Confirm archive"}</button></div>
              </div>
            </details>
          </section>
          <GraphSummary payload={payload} />
        </div>
      </div>
    </section>
  );
}

function GraphSummary({ payload }: { payload: DemoV1 }) {
  const titles = new Map(payload.steps.map(({ id, title }) => [id, title || "Untitled step"]));
  const destination = (id: string) => titles.get(id) ?? "Missing destination";

  return <section className={styles.panel} aria-labelledby="graph-heading">
    <h2 id="graph-heading">Graph summary</h2>
    {!titles.has(payload.start) && <p className={styles.error}>Choose a starting step in the editor.</p>}
    <ol className={styles.graph}>
      {payload.steps.map((step) => <li key={step.id}>
        <a className={styles.actionLink} href={`#step-${step.id}`}>{destination(step.id)}</a>
        <p className={styles.note}>{step.id === payload.start ? "Starting step · " : ""}{kinds[step.kind]}</p>
        {step.kind === "explain" && <p className={styles.note}>Continues to {destination(step.next)}</p>}
        {(step.kind === "choice" || step.kind === "sample") && <ul className={styles.routes}>
          {step.options.map((option) => <li key={option.id}>{option.label || "Untitled option"} → {destination(option.next)}</li>)}
        </ul>}
      </li>)}
    </ol>
  </section>;
}

function Targets({ steps, value, onChange, ...validation }: {
  steps: readonly DemoStep[]; value: string; onChange: (value: string) => void;
  "aria-invalid"?: boolean; "aria-describedby"?: string;
}) {
  return <select value={value} {...validation} onChange={(event) => onChange(event.target.value)}>
    {!steps.some(({ id }) => id === value) && <option value={value}>Choose a step</option>}
    {steps.map(({ id, title }) => <option key={id} value={id}>{title || "Untitled step"}</option>)}
  </select>;
}

function StepFields({ step, steps, index, issue, onChange, remove, canRemove }: {
  step: DemoStep; steps: readonly DemoStep[]; index: number;
  issue: { path?: string; message: string } | null; onChange: (value: DemoStep) => void;
  remove: () => void; canRemove: boolean;
}) {
  const targets = steps.filter(({ id }) => id !== step.id);
  const fallback = targets.find(({ kind }) => kind === "outcome")?.id ?? targets[0]?.id ?? "";
  const path = `/steps/${index}`;
  const id = `step-${step.id}`;
  const validation = (field: string, errorId = `${id}-error`) => issue?.path === `${path}/${field}`
    ? { "aria-invalid": true, "aria-describedby": errorId }
    : {};
  const optionIndex = issue?.path?.match(/\/options\/(\d+)(?:\/|$)/)?.[1];
  const issueInOption = (step.kind === "choice" || step.kind === "sample")
    && optionIndex !== undefined && Number(optionIndex) < step.options.length;
  const stepIssue = issueInOption ? null : issue;

  return <fieldset id={id} className={styles.step} tabIndex={-1} data-invalid={stepIssue ? true : undefined}
    aria-describedby={stepIssue ? `${id}-error` : undefined}>
    <legend>Step {index + 1}</legend>
    <div className={styles.fields}>
      <label>Step title <input maxLength={500} value={step.title} {...validation("title")}
        onChange={(event) => onChange({ ...step, title: event.target.value })} /></label>
      <label>Step type <select value={step.kind} {...validation("kind")}
        onChange={(event) => onChange(makeStep(step, event.target.value as Kind, fallback))}>
        {Object.entries(kinds).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
      </select></label>
    </div>
    <label>Step text <textarea maxLength={500} value={step.body} {...validation("body")}
      onChange={(event) => onChange({ ...step, body: event.target.value })} /></label>
    {step.kind === "explain" && <label>Next step <Targets steps={targets} value={step.next} {...validation("next")}
      onChange={(next) => onChange({ ...step, next })} /></label>}
    {(step.kind === "choice" || step.kind === "sample") && <>
      {step.options.map((option, position) => {
        const update = (patch: Partial<typeof option>) => onChange({
          ...step, options: step.options.map((item) => item.id === option.id ? { ...item, ...patch } : item),
        });
        const optionField = `options/${position}`;
        const optionErrorId = `${id}-option-${position}-error`;
        const optionIssue = Number(optionIndex) === position ? issue : null;
        return <fieldset className={styles.option} key={option.id} tabIndex={-1} data-invalid={optionIssue ? true : undefined}
          aria-describedby={optionIssue ? optionErrorId : undefined}>
          <legend>Option {position + 1}</legend>
          <div className={styles.fields}>
            <label>Option label <input value={option.label} maxLength={500} {...validation(`${optionField}/label`, optionErrorId)}
              onChange={(event) => update({ label: event.target.value })} /></label>
            <label>Go to step <Targets steps={targets} value={option.next} {...validation(`${optionField}/next`, optionErrorId)}
              onChange={(next) => update({ next })} /></label>
          </div>
          {optionIssue && <p className={styles.error} id={optionErrorId}>{optionIssue.message}</p>}
          {step.options.length > 2 && <div><button type="button" className="secondary"
            onClick={() => onChange({ ...step, options: step.options.filter(({ id }) => id !== option.id) })}>Remove option</button></div>}
        </fieldset>;
      })}
      {step.options.length < 5 && <div><button type="button" className="secondary" onClick={() => onChange({
        ...step, options: [...step.options, { id: uid("action"), label: "", next: fallback }],
      })}>Add option</button></div>}
    </>}
    {stepIssue && <p className={styles.error} id={`${id}-error`}>{stepIssue.message}</p>}
    {canRemove && <div><button onClick={remove} type="button" className={`secondary ${styles.destructive}`}>Remove step</button></div>}
  </fieldset>;
}
