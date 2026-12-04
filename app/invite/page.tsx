/**
 * [INPUT]: Reads identity from the server session while the claim stays in the browser fragment.
 * [OUTPUT]: Presents the invitation claim screen.
 * [POS]: Keeps invitation tokens out of HTTP navigation and referrers.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { getPageSession } from "@/server/auth";
import { Invitation } from "./invitation";

export default async function InvitePage() {
  const session = await getPageSession();
  return <Invitation signedIn={Boolean(session)} />;
}
