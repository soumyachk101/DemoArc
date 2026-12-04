/**
 * [INPUT]: Reads the session, event membership, and demos. Uses dashboard-shell.module.css for the private workspace.
 * [OUTPUT]: Renders Landing for visitors and preview requests. Places account actions above Dashboard for signed-in accounts.
 * [POS]: Keeps workspace access server-owned and public play independent.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import Link from "next/link";
import { getPageSession } from "@/server/auth";
import { listDemos } from "@/server/pilot/demos";
import { canCreateEvent, listEvents } from "@/server/pilot/events";
import styles from "./dashboard-shell.module.css";
import { Landing } from "./landing/landing";
import { Dashboard } from "./workspace/dashboard";
import { SignOut } from "./workspace/identity";

export default async function Home({ searchParams }: {
  searchParams: Promise<{ event?: string | string[]; view?: string | string[] }>;
}) {
  const { event, view } = await searchParams;
  const session = await getPageSession();
  if (!session || view === "landing") return <Landing signedIn={Boolean(session)} />;

  const { events } = await listEvents(session.user.id);
  const selected = events.find(({ id }) => id === event) ?? events[0];
  const data = selected ? await listDemos(session.user.id, selected.id) : { demos: [] };
  return (
    <section className={styles.shell} aria-labelledby="workspace-title">
      <header className={styles.header}>
        <h1 id="workspace-title" className={styles.title}>Demo workspace</h1>
        <div className={styles.account} role="group" aria-label="Account actions">
          <Link className={styles.preview} href="/?view=landing">View landing page</Link>
          <SignOut />
        </div>
      </header>
      <Dashboard key={selected?.id ?? "workspace"} events={events} selected={selected}
        demos={data.demos} canCreate={canCreateEvent(session.user.id)} />
    </section>
  );
}
