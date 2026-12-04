/**
 * [INPUT]: Uses the current published revision identified by the stable public slug.
 * [OUTPUT]: Renders a safe simulation summary or the unavailable page.
 * [POS]: Leaves run creation to explicit player actions.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { notFound } from "next/navigation";
import { publicSummary } from "@/server/pilot/runs";
import { Player } from "./player";

export const dynamic = "force-dynamic";

export default async function DemoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const summary = await publicSummary(slug);
  if (!summary) notFound();
  return <Player slug={slug} summary={summary} />;
}
