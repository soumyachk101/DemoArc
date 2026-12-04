/**
 * [INPUT]: Reads the selected membership and visible demos from Home. Uses client.ts for mutations, UTC counts, and private reports.
 * [OUTPUT]: Exports the role-specific Dashboard and the CopyButton shared with the studio.
 * [POS]: Keeps organizer publishing and review controls inside the event. Builders enter the studio through their own drafts.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DemoSummary } from "@/server/pilot/demos";
import type { EventSummary } from "@/server/pilot/domain";
import type { DemoReport } from "@/server/pilot/reports";
import { api, RequestError, useTask } from "./client";
import styles from "./workspace.module.css";

type Metrics = { demos: { id: string; title: string; starts: number; completed: number }[];
  starts: number; completed: number };
type Dates = { from: string; to: string };
const visibilityLabels: Record<DemoSummary["visibility"], string> = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  archived: "Archived",
};
const count = new Intl.NumberFormat("en-US");

function initialDates(): Dates {
  const now = new Date();
  const first = new Date(now);
  first.setUTCDate(first.getUTCDate() - 29);
  return { from: first.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) };
}

export function CopyButton({ href, label }: { href: string; label: string }) {
  const [message, setMessage] = useState("");
  return <div className={styles.actions}><button type="button" className="secondary" onClick={async () => {
    try {
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      setMessage("Link copied.");
    } catch {
      setMessage("Open the link to copy its address.");
    }
  }}>{label}</button><span className={styles.note} role="status">{message}</span></div>;
}

function Feedback({ error, message }: { error?: string; message?: string }) {
  return <div className={styles.feedback}>
    <p className={styles.error} role="alert">{error}</p>
    <p className={styles.receipt} role="status">{message}</p>
  </div>;
}

function EventSwitcher({ events, selected }: { events: EventSummary[]; selected: EventSummary }) {
  if (events.length < 2) return null;
  return <nav className={styles.switcher} aria-label="Your events">
    <details onKeyDown={(event) => {
      if (event.key === "Escape" && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }}>
      <summary>Switch event</summary>
      <ul>
        {events.map((event) => <li key={event.id}>
          <Link href={`/?event=${event.id}`} aria-current={event.id === selected.id ? "page" : undefined}>
            <span>{event.title}</span>{event.id === selected.id && <small>Selected</small>}
          </Link>
        </li>)}
      </ul>
    </details>
  </nav>;
}

export function Dashboard({ events, selected, demos, canCreate }: {
  events: EventSummary[];
  selected?: EventSummary;
  demos: DemoSummary[];
  canCreate: boolean;
}) {
  const router = useRouter();
  const { error, pending, run } = useTask();
  const [invite, setInvite] = useState("");
  const [notice, setNotice] = useState("");
  const [feedbackAt, setFeedbackAt] = useState("");
  const organizer = selected?.role === "organizer";
  const open = selected?.state === "open";
  const eventPath = selected ? `/api/events/${selected.id}` : "";
  const drafts = demos.filter((demo) => demo.visibility !== "published");
  const published = demos.filter((demo) => demo.visibility === "published");
  const resume = drafts.find((demo) => demo.editable) ?? published.find((demo) => demo.editable);

  function perform(location: string, action: () => Promise<void>) {
    void run(async () => {
      setFeedbackAt(location);
      setNotice("");
      await action();
    });
  }

  function feedback(location: string, progress: string) {
    const active = feedbackAt === location;
    return <Feedback error={active ? error?.message : undefined}
      message={active ? (pending ? progress : notice) : undefined} />;
  }

  function create(event: FormEvent<HTMLFormElement>, kind: "event" | "demo") {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get("title");
    perform(kind, async () => {
      const { id } = await api<{ id: string }>(kind === "event" ? "/api/events" : `${eventPath}/demos`,
        "POST", { title });
      router.push(kind === "event" ? `/?event=${id}` : `/studio/${id}`);
    });
  }

  const draftForm = <form className={styles.createForm} onSubmit={(event) => create(event, "demo")}>
    <label>Demo title <input name="title" required maxLength={100} aria-describedby="sample-draft-hint" /></label>
    <button type="submit" className={organizer || resume ? styles.secondary : undefined} disabled={pending}>Create sample draft</button>
    <p id="sample-draft-hint" className={styles.note}>The studio opens with a sample scenario you can edit.</p>
    {feedback("demo", "Creating draft…")}
  </form>;

  return <div className={styles.workspace}>
    {selected && <>
      <header className={styles.eventHeader}>
        <div className={styles.contextRow}>
          <div className={styles.eventMeta}>
            <span>{organizer ? "Organizer" : "Builder"}</span>
            <span className={styles.windowState} data-open={open}>
              {open ? "Open for publishing" : "Publishing closed"}
            </span>
          </div>
          <EventSwitcher events={events} selected={selected} />
        </div>
        <h2>{selected.title}</h2>
        <div className={styles.directory}>
          <p><strong>{count.format(published.length)}</strong> {published.length === 1 ? "published demo" : "published demos"}</p>
          <div className={styles.actions}>
            <Link className={styles.textLink} href={`/e/${selected.slug}`}>Open event directory</Link>
            {organizer && <CopyButton href={`/e/${selected.slug}`} label="Copy directory link" />}
          </div>
        </div>
      </header>

      {organizer ? <div className={styles.access}>
        <section className={styles.actionSection} aria-labelledby="event-invites">
          <h3 id="event-invites">Builder invitations</h3>
          <p className={styles.note}>{open ? "Each invitation admits one builder and expires after 72 hours."
            : "Reopen the event to create a new invitation."}</p>
          <button type="button" disabled={pending || !open} onClick={() => perform("invite", async () => {
            const result = await api<{ inviteUrl: string }>(`${eventPath}/invites`, "POST", {});
            setInvite(result.inviteUrl);
            setNotice("Invitation ready to share.");
          })}>Create invitation link</button>
          {invite && open && <div className={styles.inviteLink}>
            <a href={invite}>{invite}</a>
            <CopyButton key={invite} href={invite} label="Copy invitation link" />
          </div>}
          {feedback("invite", "Creating invitation…")}
        </section>
        <section className={styles.actionSection} aria-labelledby="publish-window">
          <h3 id="publish-window">Publishing window</h3>
          <p className={styles.note}>{open
            ? "Closing pauses publishing and expires unused invitations. Published demos stay available."
            : "Publishing is paused. Builders can still create and edit drafts."}</p>
          <button type="button" className={open ? styles.consequential : undefined} disabled={pending}
            onClick={() => perform("window", async () => {
              const state = open ? "closed" : "open";
              await api(`${eventPath}/state`, "POST", { state });
              if (state === "closed") setInvite("");
              setNotice(state === "closed" ? "Event closed." : "Event reopened.");
              router.refresh();
            })}>{open ? "Close event" : "Reopen event"}</button>
          {feedback("window", "Updating publishing window…")}
        </section>
      </div> : <section className={styles.builderAction} aria-labelledby="builder-action">
        <div>
          <h3 id="builder-action">{resume ? "Continue your draft" : "Start a draft"}</h3>
          {resume && <p className={styles.resumeTitle}>{resume.title}</p>}
          {!open && <p className={styles.note}>You can edit your draft while publishing is closed.</p>}
        </div>
        {resume ? <Link className={styles.primaryLink} href={`/studio/${resume.id}`}>Resume draft</Link> : draftForm}
      </section>}

      {organizer && <nav className={styles.sectionNav} aria-label="Event sections">
        <a href="#event-demos">Event demos</a><a href="#event-runs">Public runs</a><a href="#event-reports">Private reports</a>
      </nav>}
      <div className={organizer ? styles.eventGrid : styles.builderGrid}>
        <section className={styles.collection} aria-labelledby="event-demos">
          <h3 id="event-demos">Event demos</h3>
          {(organizer ? [published, drafts] : [drafts, published]).map((group) => {
            const isPublished = group === published;
            const heading = isPublished ? "Published demos" : "Your drafts";
            return <div className={styles.demoGroup} key={heading}>
              <h4>{heading} <span>{count.format(group.length)}</span></h4>
              {group.length ? <ul className={styles.entries}>
                {group.map((demo) => <li className={styles.demoRow} key={demo.id}>
                  <div className={styles.rowTitle}>
                    <strong id={`demo-title-${demo.id}`}>{demo.title}</strong>
                    <span className={styles.state} data-active={isPublished}>{visibilityLabels[demo.visibility]}</span>
                  </div>
                  <div className={styles.actions}>
                    {demo.editable && <Link className={styles.textLink} aria-describedby={`demo-title-${demo.id}`} href={`/studio/${demo.id}`}>Edit draft</Link>}
                    {demo.publicUrl && <Link className={styles.textLink} aria-describedby={`demo-title-${demo.id}`} href={demo.publicUrl}>Open simulation</Link>}
                    {organizer && demo.publicUrl && <button className={styles.consequential} type="button" disabled={pending}
                      aria-describedby={`demo-title-${demo.id}`}
                      onClick={() => perform("demos", async () => {
                        await api(`/api/demos/${demo.id}/unpublish`, "POST", {});
                        setNotice(`“${demo.title}” unpublished.`);
                        router.refresh();
                      })}>Unpublish</button>}
                  </div>
                </li>)}
              </ul> : <p className={styles.empty}>{isPublished
                ? "The event directory is empty. Demos appear here when published."
                : "You have no unpublished drafts."}</p>}
            </div>;
          })}
          {feedback("demos", "Unpublishing demo…")}
          {(organizer || resume) && <div className={styles.newDraft}><h4>New draft</h4>{draftForm}</div>}
        </section>
        {organizer && <div className={styles.reviewColumn}>
          <MetricsPanel eventPath={eventPath} />
          <ReportQueue eventPath={eventPath} demos={demos} />
        </div>}
      </div>
    </>}
    {!selected && !canCreate && <section className={styles.onboarding}>
      <h2>No events yet</h2>
      <p>Open the invitation link from your organizer to join an event.</p>
    </section>}
    {canCreate && <section className={selected ? styles.createEvent : styles.onboarding} aria-labelledby="create-event-heading">
      <div>
        <h2 id="create-event-heading">Create an event</h2>
        <p id="event-title-hint" className={styles.note}>Choose the title builders and visitors will see in the event directory.</p>
      </div>
      <form className={styles.createForm} onSubmit={(event) => create(event, "event")}>
        <label>Event title <input name="title" required maxLength={100} aria-describedby="event-title-hint" /></label>
        <button type="submit" className={selected ? styles.secondary : undefined} disabled={pending}>Create event</button>
        {feedback("event", "Creating event…")}
      </form>
    </section>}
  </div>;
}

const reportReasons: Record<DemoReport["reason"], string> = {
  private_data: "Private data", misleading: "Misleading content", inappropriate: "Inappropriate content",
};

function ReportQueue({ eventPath, demos }: { eventPath: string; demos: DemoSummary[] }) {
  const router = useRouter();
  const [reports, setReports] = useState<DemoReport[] | null>(null);
  const [notice, setNotice] = useState("");
  const { pending, error, run } = useTask();

  function review(progress: string, action: () => Promise<void>) {
    void run(async () => {
      setNotice(progress);
      await action();
    });
  }

  return <section className={styles.reportPanel} aria-labelledby="event-reports">
    <h3 id="event-reports">Private reports</h3>
    {reports === null && <p className={styles.note}>Check visitor reports for demos in this event.</p>}
    <button type="button" className={styles.secondary} disabled={pending} onClick={() => review("Checking reports…", async () => {
      const data = await api<{ reports: DemoReport[] }>(`${eventPath}/reports`);
      setReports(data.reports);
      setNotice(data.reports.length ? `${count.format(data.reports.length)} awaiting review.` : "");
    })}>Check reports</button>
    {reports && (reports.length ? <ul className={styles.entries}>
      {reports.map((report) => <li key={report.id} className={styles.reportRow}>
        <strong>{report.title}</strong>
        <p className={styles.note}>{reportReasons[report.reason]}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} disabled={pending} onClick={() => review("Marking report reviewed…", async () => {
            await api(`${eventPath}/reports`, "POST", { reportId: report.id });
            setReports((items) => items?.filter((item) => item.id !== report.id) ?? []);
            setNotice("Report marked reviewed.");
          })}>Mark reviewed</button>
          {demos.some((demo) => demo.id === report.demoId && demo.publicUrl) &&
            <button type="button" className={styles.consequential} disabled={pending}
              onClick={() => review("Unpublishing reported demo…", async () => {
                await api(`/api/demos/${report.demoId}/unpublish`, "POST", {});
                setNotice("Reported demo unpublished.");
                router.refresh();
              })}>Unpublish reported demo</button>}
        </div>
      </li>)}
    </ul> : <p className={styles.empty} role="status">No reports awaiting review.</p>)}
    <Feedback error={error?.message} message={error ? "" : notice} />
  </section>;
}

function MetricsPanel({ eventPath }: { eventPath: string }) {
  const [dates, setDates] = useState(initialDates);
  const [applied, setApplied] = useState(dates);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    api<Metrics>(`${eventPath}/metrics?${new URLSearchParams(applied)}`).then((value) => {
      if (!ignore) setMetrics(value);
    }, (cause: unknown) => {
      if (!ignore) setFailure(cause instanceof RequestError ? cause.message : "Metrics are temporarily unavailable.");
    }).finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [eventPath, applied]);

  return <section className={styles.metricsPanel} aria-labelledby="event-runs">
    <h3 id="event-runs">Public runs</h3>
    <p className={styles.note}>By run start date in UTC. Includes demos with a published revision.</p>
    <form className={styles.filters} onSubmit={(event) => {
      event.preventDefault();
      setLoading(true);
      setFailure("");
      setApplied({ ...dates });
    }}>
      <label>From <input type="date" value={dates.from} required onChange={(event) => setDates({ ...dates, from: event.target.value })} /></label>
      <label>Through <input type="date" value={dates.to} min={dates.from} required onChange={(event) => setDates({ ...dates, to: event.target.value })} /></label>
      <button type="submit" className={styles.secondary} disabled={loading}>Update counts</button>
    </form>
    {loading ? <p className={styles.empty} role="status">Loading counts…</p>
      : failure ? <p className={styles.error} role="alert">{failure} Select Update counts to retry.</p> : metrics && <>
        <p className={styles.range} role="status">{applied.from} – {applied.to} UTC</p>
        <dl className={styles.totals}>
          <div><dt>Starts</dt><dd data-testid="starts">{count.format(metrics.starts)}</dd></div>
          <div><dt>Completions</dt><dd data-testid="completions">{count.format(metrics.completed)}</dd></div>
        </dl>
        {metrics.starts === 0 && <p className={styles.note}>{metrics.demos.length
          ? "No public runs in this date range."
          : "Counts begin when a visitor starts a published demo."}</p>}
        {metrics.demos.length > 0 && <table className={styles.countsTable}>
          <caption>Counts by demo</caption>
          <thead><tr><th scope="col">Demo</th><th scope="col">Starts</th><th scope="col">Completions</th></tr></thead>
          <tbody>{metrics.demos.map((demo) => <tr key={demo.id}>
            <th scope="row">{demo.title}</th>
            <td>{count.format(demo.starts)}</td><td>{count.format(demo.completed)}</td>
          </tr>)}</tbody>
        </table>}
      </>}
  </section>;
}
