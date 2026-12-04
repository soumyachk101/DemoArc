/**
 * [INPUT]: Uses Better Auth’s credential and Google routes, account-page options, and embedded sign-in callbacks.
 * [OUTPUT]: Exports Identity, SignOut, and useFragment.
 * [POS]: Shares account controls across entry, invitation, and reporting.
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
"use client";

import { type FormEvent, useEffect, useId, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { api, RequestError, useTask } from "./client";
import accountStyles from "../sign-in/account-entry.module.css";
import styles from "./workspace.module.css";

const subscribe = (update: () => void) => {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
};
const fragment = () => window.location.hash.slice(1);
const noFragment = () => "";

export function useFragment(field: string): string | null {
  return new URLSearchParams(useSyncExternalStore(subscribe, fragment, noFragment)).get(field);
}

type AccountEntryOptions = {
  mode: "sign-in" | "sign-up";
  googleEnabled: boolean;
  googleNotice?: string;
};

export function Identity({ entry, onSignedIn }: { entry?: AccountEntryOptions; onSignedIn?: () => void }) {
  const id = useId();
  const router = useRouter();
  const [embeddedRegister, setRegister] = useState(false);
  const register = entry ? entry.mode === "sign-up" : embeddedRegister;
  const [method, setMethod] = useState<"email" | "google">("email");
  const [redirecting, setRedirecting] = useState(false);
  const [notice, setNotice] = useState(entry?.googleNotice);
  const { error, pending, clearError, run } = useTask();
  const busy = pending || redirecting;

  useEffect(() => {
    if (!redirecting) return;
    function resume(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setRedirecting(false);
      if (method === "google") setNotice("Google sign-in was interrupted. Try again or continue with email.");
    }
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, [method, redirecting]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const email = values.get("email");
    const password = values.get("password");
    const name = values.get("name");
    void run(async () => {
      setMethod("email");
      setNotice(undefined);
      const session = await api<{ token: string }>(`/api/auth/${register ? "sign-up" : "sign-in"}/email`, "POST",
        register ? { email, password, name } : { email, password });
      if (!session?.token) throw new RequestError("Your session could not be started. Please sign in again.", 0);
      if (onSignedIn) {
        onSignedIn();
        router.refresh();
      } else if (entry) {
        window.location.replace("/");
        setRedirecting(true);
      } else window.location.reload();
    });
  }

  function continueWithGoogle() {
    if (!entry?.googleEnabled || busy) return;
    void run(async () => {
      setMethod("google");
      setNotice(undefined);
      const result = await api<{ url: string; redirect: boolean }>("/api/auth/sign-in/social", "POST", {
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: entry.mode === "sign-up" ? "/sign-up" : "/sign-in",
      });
      if (!result?.redirect || !result.url?.startsWith("https://accounts.google.com/")) {
        throw new RequestError("Google sign-in could not start. Try again or continue with email.", 0);
      }
      window.location.assign(result.url);
      setRedirecting(true);
    });
  }

  const Container = entry ? "div" : "section";
  return (
    <Container className={entry ? accountStyles.controls : styles.identity} aria-labelledby={entry ? undefined : `${id}-heading`}>
      {entry?.googleEnabled && <>
        <div className={accountStyles.provider}>
          <button className={`secondary ${accountStyles.google}`} type="button" onClick={continueWithGoogle} aria-live="polite"
            disabled={busy}>
            {busy && method === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          {method === "google" && error && <p role="alert" className={styles.error}>{error.message}</p>}
        </div>
        <p className={accountStyles.divider}>or use email</p>
      </>}
      {entry && notice && <p role="status" className={accountStyles.notice}>{notice}</p>}
      {!entry && <h2 id={`${id}-heading`}>{register ? "Create an account" : "Sign in"}</h2>}
      <form className={styles.identityForm} onSubmit={submit}>
        {register && <div className={styles.field}>
          <label htmlFor={`${id}-name`}>Name</label>
          <input id={`${id}-name`} name="name" autoComplete="name" maxLength={100} required />
        </div>}
        <div className={styles.field}>
          <label htmlFor={`${id}-email`}>Email</label>
          <input id={`${id}-email`} name="email" type="email" autoComplete="username"
            autoCapitalize="none" spellCheck={false} maxLength={254} required />
        </div>
        <div className={styles.field}>
          <label htmlFor={`${id}-password`}>Password</label>
          {register && <p className={styles.note} id={`${id}-password-hint`}>Use at least 12 characters.</p>}
          <input id={`${id}-password`} name="password" type="password" autoComplete={register ? "new-password" : "current-password"}
            minLength={register ? 12 : undefined} maxLength={128}
            aria-describedby={register ? `${id}-password-hint` : undefined} required />
        </div>
        <p className={styles.error} role="alert">{method === "email" && error?.message}</p>
        <button type="submit" disabled={busy} aria-live="polite">
          {register ? (busy && method === "email" ? "Creating account…" : "Create account")
            : (busy && method === "email" ? "Signing in…" : "Sign in")}
        </button>
      </form>
      {entry && !entry.googleEnabled && <p className={styles.note}>Google sign-in is unavailable. Use the email form above.</p>}
      {!entry && <button type="button" className={`secondary ${styles.switchIdentity}`} disabled={busy}
        onClick={() => { clearError(); setRegister(!embeddedRegister); }}>
        {register ? "Use an existing account" : "Create an account"}
      </button>}
    </Container>
  );
}

export function SignOut() {
  const router = useRouter();
  const { error, pending, run } = useTask();
  return <div className={styles.signOut}><button type="button" className="secondary" disabled={pending} onClick={() => {
    void run(async () => { await api("/api/auth/sign-out", "POST", {}); router.refresh(); });
  }}>{pending ? "Signing out…" : "Sign out"}</button><p className={styles.error} role="alert">{error?.message}</p></div>;
}
