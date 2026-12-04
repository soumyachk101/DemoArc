/**
 * [INPUT]: Passes the OAuth callback query to AccountEntry.
 * [OUTPUT]: Exposes the sign-in page at /sign-in.
 * [POS]: Selects existing-account entry for the shared account screen.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { AccountEntry, type AccountPageProps } from "./account-entry";

export const metadata = { title: "Sign in" };

export default function SignInPage({ searchParams }: AccountPageProps) {
  return <AccountEntry mode="sign-in" searchParams={searchParams} />;
}
