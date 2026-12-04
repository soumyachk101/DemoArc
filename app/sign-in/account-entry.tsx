/**
 * [INPUT]: Reads the Better Auth session, Google availability, and the callback error code.
 * [OUTPUT]: Renders the shared account page or redirects a signed-in visitor to the workspace.
 * [POS]: Supplies public options to Identity for both dedicated account routes.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { Identity } from "@/app/workspace/identity";
import { getAuth, getPageSession } from "@/server/auth";
import styles from "./account-entry.module.css";

export type AccountPageProps = { searchParams: Promise<{ error?: string | string[] }> };

function googleNotice(error: string | string[] | undefined) {
  if (!error) return;
  if (error === "access_denied") return "Google sign-in was canceled. Try again or continue with email.";
  if (error === "account_not_linked") return "This account uses another sign-in method. Sign in with your original method.";
  return "Google sign-in could not finish. Try again or continue with email.";
}

export async function AccountEntry({ mode, searchParams }: AccountPageProps & { mode: "sign-in" | "sign-up" }) {
  const auth = getAuth();
  const session = await getPageSession();
  if (session) redirect("/");

  const register = mode === "sign-up";
  const { error } = await searchParams;
  return (
    <section className={styles.canvas} aria-labelledby="account-heading">
      <div className={styles.sheet}>
        <header className={styles.intro}>
          <h1 id="account-heading">{register ? "Create an account" : "Sign in"}</h1>
          <p>{register ? "Use your account to join an event and build your demo." : "Open your DemoArc workspace."}</p>
        </header>
        <Identity entry={{ mode, googleEnabled: Boolean(auth.options.socialProviders?.google), googleNotice: googleNotice(error) }} />
        <p className={styles.switchMode}>
          {register ? "Already have an account? " : "New to DemoArc? "}
          <Link href={register ? "/sign-in" : "/sign-up"}>{register ? "Sign in" : "Create an account"}</Link>
        </p>
      </div>
    </section>
  );
}
