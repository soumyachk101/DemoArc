/**
 * [INPUT]: Reads the signed-in identity for private reporting.
 * [OUTPUT]: Renders the report form without exposing viewer or organizer records.
 * [POS]: Provides the manual takedown path from a public simulation.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { getPageSession } from "@/server/auth";
import { ReportForm } from "./report-form";

export default async function ReportPage() {
  const session = await getPageSession();
  return <ReportForm signedIn={Boolean(session)} />;
}
