/**
 * [INPUT]: Passes the OAuth callback query to the shared AccountEntry.
 * [OUTPUT]: Exposes the registration page at /sign-up.
 * [POS]: Selects new-account entry for the same identity adapter used at /sign-in.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { AccountEntry, type AccountPageProps } from "../sign-in/account-entry";

export const metadata = { title: "Create an account" };

export default function SignUpPage({ searchParams }: AccountPageProps) {
  return <AccountEntry mode="sign-up" searchParams={searchParams} />;
}
