/**
 * [INPUT]: Uses the event’s unlisted public slug.
 * [OUTPUT]: Lists only published simulation links and the event's public title.
 * [POS]: Shares demos without disclosing private event records or running a simulation.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import { readDirectory } from "@/server/pilot/events";

export default async function EventDirectory({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[0-9a-f-]{36}$/.test(slug)) notFound();
  const event = await readDirectory(slug);
  if (!event) notFound();
  return (
    <section className="public-page">
      <h1>{event.title}</h1>
      <section className="surface stack">
        <h2>Interactive simulations</h2>
        {event.demos.length === 0 ? (
          <p className="subtle">No simulations are published yet.</p>
        ) : (
          <ul className="directory-list" role="list">
            {event.demos.map((demo) => (
              <li key={demo.href}>
                <Link className="directory-link" href={demo.href}>{demo.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
