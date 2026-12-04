/**
 * [INPUT]: Uses the signed-in subject and the requested draft UUID.
 * [OUTPUT]: Renders the owner’s draft studio or a uniform unavailable page.
 * [POS]: Resolves access on the server before sending any draft data to the browser.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { notFound, redirect } from "next/navigation";
import { getPageSession } from "@/server/auth";
import { readDraft } from "@/server/pilot/demos";
import { PilotError } from "@/server/pilot/domain";
import { readId } from "@/server/pilot/http";
import { Studio } from "./studio";

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getPageSession();
  if (!session) redirect("/sign-in");
  const unavailable = (error: unknown): never => {
    if (error instanceof PilotError && error.status === 404) notFound();
    throw error;
  };
  const id = await readId({ params }).catch(unavailable);
  const draft = await readDraft(session.user.id, id).catch(unavailable);
  if (draft.visibility === "archived") notFound();
  return <Studio id={id} draft={draft} />;
}
